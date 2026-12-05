import { existsSync } from 'node:fs';
import path from 'node:path';
import {
  isLosslessCodec,
  LibraryTypes,
  type MusicAlbumDetail,
  type MusicAlbumSummary,
  type MusicArtistDetail,
  type MusicArtistRef,
  type MusicArtistSummary,
  type MusicPage,
  type MusicTrack,
} from '@seerial/domain';
import { In } from 'typeorm';
import { AlbumArtistModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumArtistModel';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { ArtistModel } from '@/api/v1/artists/infrastructure/persistence/models/ArtistModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import type { MusicQueriesPort, SongRow } from '../../../application/ports/MusicQueriesPort';

/** SQLite limits the number of bound parameters of a statement */
const IN_CHUNK_SIZE = 500;

/** Served by `GET /images/animated-artwork` (square variant) */
const ANIMATED_ARTWORK_FILE = 'square_animated_artwork.mp4';

interface AlbumStats {
  songCount: number;
  hasDolbyAtmos: boolean;
}

const compareText = (a: string, b: string) =>
  a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

/** Runs a `WHERE id IN (...)` style query in chunks and joins the results. */
async function findInChunks<T>(ids: string[], find: (ids: string[]) => Promise<T[]>): Promise<T[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const results = await Promise.all(chunk(unique, IN_CHUNK_SIZE).map(find));
  return results.flat();
}

function artistsOf(album: AlbumModel): MusicArtistRef[] {
  return (album.albumArtists ?? [])
    .filter((relation) => !!relation.artist)
    .map((relation) => ({ id: relation.artist.id, name: relation.artist.name }));
}

function toAlbumSummary(album: AlbumModel, stats: AlbumStats | undefined): MusicAlbumSummary {
  return {
    id: album.id,
    libraryId: album.libraryId,
    title: album.title,
    year: album.year ?? '',
    genres: album.genres ?? [],
    coverSrc: album.coverSrc || null,
    artists: artistsOf(album),
    songCount: stats?.songCount ?? 0,
    hasDolbyAtmos: stats?.hasDolbyAtmos ?? false,
  };
}

function compareTracks(a: MusicTrack, b: MusicTrack): number {
  return (a.discNumber || 0) - (b.discNumber || 0) || (a.trackNumber || 0) - (b.trackNumber || 0);
}

export class MusicQueriesRepositoryImpl implements MusicQueriesPort {
  /** Music libraries the user can read */
  private async getMusicLibraryIds(allowedLibraryIds: string[] | null): Promise<string[]> {
    const libraries = await LibraryModel.find({
      where: { type: LibraryTypes.MUSIC },
      select: { id: true },
    });
    const ids = libraries.map((library) => library.id);
    return allowedLibraryIds === null ? ids : ids.filter((id) => allowedLibraryIds.includes(id));
  }

  private async loadAlbums(libraryIds: string[]): Promise<AlbumModel[]> {
    if (libraryIds.length === 0) return [];
    return AlbumModel.find({
      where: { libraryId: In(libraryIds) },
      relations: ['albumArtists', 'albumArtists.artist'],
    });
  }

  private async loadAlbumsById(albumIds: string[]): Promise<AlbumModel[]> {
    return findInChunks(albumIds, (ids) =>
      AlbumModel.find({
        where: { id: In(ids) },
        relations: ['albumArtists', 'albumArtists.artist'],
      }),
    );
  }

  /** Number of songs and Dolby Atmos presence of every album */
  private async loadAlbumStats(): Promise<Map<string, AlbumStats>> {
    const rows = await SongModel.createQueryBuilder('song')
      .select('song.albumId', 'albumId')
      .addSelect('COUNT(song.id)', 'songCount')
      .addSelect('MAX(CASE WHEN song.hasDolbyAtmos = 1 THEN 1 ELSE 0 END)', 'atmos')
      .where('song.albumId IS NOT NULL')
      .groupBy('song.albumId')
      .getRawMany<{ albumId: string; songCount: number | string; atmos: number | string }>();

    return new Map(
      rows.map((row) => [
        row.albumId,
        { songCount: Number(row.songCount) || 0, hasDolbyAtmos: Number(row.atmos) === 1 },
      ]),
    );
  }

  async getAlbums(allowedLibraryIds: string[] | null): Promise<MusicAlbumSummary[]> {
    const libraryIds = await this.getMusicLibraryIds(allowedLibraryIds);
    const [albums, stats] = await Promise.all([this.loadAlbums(libraryIds), this.loadAlbumStats()]);

    return albums
      .map((album) => toAlbumSummary(album, stats.get(album.id)))
      .sort((a, b) => compareText(a.title, b.title));
  }

  async getAlbum(albumId: string): Promise<MusicAlbumDetail | null> {
    const album = await AlbumModel.findOne({
      where: { id: albumId },
      relations: ['albumArtists', 'albumArtists.artist'],
    });
    if (!album) return null;

    const songs = await SongModel.find({ where: { albumId } });
    const tracks = (await this.toTracks(songs)).sort(compareTracks);

    return {
      ...toAlbumSummary(album, {
        songCount: tracks.length,
        hasDolbyAtmos: tracks.some((track) => track.hasDolbyAtmos),
      }),
      description: album.description ?? '',
      folder: album.folder ?? '',
      hasAnimatedArtwork:
        !!album.folder && existsSync(path.join(album.folder, ANIMATED_ARTWORK_FILE)),
      totalDuration: tracks.reduce((total, track) => total + (track.duration || 0), 0),
      isLossless: tracks.length > 0 && tracks.every((track) => track.isLossless),
      tracks,
    };
  }

  /**
   * Albums whose files changed most recently. Albums have no creation date, so the modification
   * time of their songs is used instead (a new album has new files).
   */
  async getRecentlyAdded(
    allowedLibraryIds: string[] | null,
    limit: number,
  ): Promise<MusicAlbumSummary[]> {
    const libraryIds = await this.getMusicLibraryIds(allowedLibraryIds);
    if (libraryIds.length === 0) return [];

    const rows = await SongModel.createQueryBuilder('song')
      .innerJoin(AlbumModel, 'album', 'album.id = song.albumId')
      .select('song.albumId', 'albumId')
      .addSelect('MAX(song.fileModifiedAt)', 'modifiedAt')
      .where('album.libraryId IN (:...libraryIds)', { libraryIds })
      .groupBy('song.albumId')
      .orderBy('modifiedAt', 'DESC')
      .limit(limit)
      .getRawMany<{ albumId: string; modifiedAt: number | null }>();

    const order = rows.map((row) => row.albumId);
    const [albums, stats] = await Promise.all([this.loadAlbumsById(order), this.loadAlbumStats()]);
    const byId = new Map(albums.map((album) => [album.id, album] as const));

    return order
      .map((id) => byId.get(id))
      .filter((album): album is AlbumModel => !!album)
      .map((album) => toAlbumSummary(album, stats.get(album.id)));
  }

  async getArtists(allowedLibraryIds: string[] | null): Promise<MusicArtistSummary[]> {
    const albums = await this.getAlbums(allowedLibraryIds);
    const artists = new Map<string, MusicArtistSummary>();

    for (const album of albums) {
      for (const artist of album.artists) {
        const existing = artists.get(artist.id);
        if (existing) {
          existing.albumCount += 1;
          existing.imageSrc ??= album.coverSrc;
        } else {
          artists.set(artist.id, {
            id: artist.id,
            name: artist.name,
            albumCount: 1,
            imageSrc: album.coverSrc,
          });
        }
      }
    }

    return [...artists.values()].sort((a, b) => compareText(a.name, b.name));
  }

  async getArtist(
    artistId: string,
    allowedLibraryIds: string[] | null,
  ): Promise<MusicArtistDetail | null> {
    const artist = await ArtistModel.findOne({ where: { id: artistId } });
    if (!artist) return null;

    const libraryIds = await this.getMusicLibraryIds(allowedLibraryIds);
    const relations = await AlbumArtistModel.find({
      where: { artistId },
      select: { albumId: true },
    });
    const albums = (
      await this.loadAlbumsById(relations.map((relation) => relation.albumId))
    ).filter((album) => libraryIds.includes(album.libraryId));

    const stats = await this.loadAlbumStats();
    const summaries = albums
      .map((album) => toAlbumSummary(album, stats.get(album.id)))
      // Newest first, like the discography of a streaming service
      .sort((a, b) => (b.year || '').localeCompare(a.year || '') || compareText(a.title, b.title));

    const songs = await findInChunks(
      summaries.map((album) => album.id),
      (ids) => SongModel.find({ where: { albumId: In(ids) } }),
    );
    const albumOrder = new Map(summaries.map((album, index) => [album.id, index]));
    const tracks = (await this.toTracks(songs)).sort(
      (a, b) =>
        (albumOrder.get(a.albumId ?? '') ?? 0) - (albumOrder.get(b.albumId ?? '') ?? 0) ||
        compareTracks(a, b),
    );

    return {
      id: artist.id,
      name: artist.name,
      albumCount: summaries.length,
      imageSrc: summaries.find((album) => album.coverSrc)?.coverSrc ?? null,
      albums: summaries,
      tracks,
    };
  }

  async getSongs(
    allowedLibraryIds: string[] | null,
    { offset, limit, search }: { offset: number; limit: number; search?: string },
  ): Promise<MusicPage<MusicTrack>> {
    const libraryIds = await this.getMusicLibraryIds(allowedLibraryIds);
    if (libraryIds.length === 0) return { items: [], total: 0, offset, limit };

    const query = SongModel.createQueryBuilder('song')
      .innerJoin(AlbumModel, 'album', 'album.id = song.albumId')
      .where('album.libraryId IN (:...libraryIds)', { libraryIds });

    const term = search?.trim().toLowerCase();
    if (term) {
      // `artists` is a JSON array of names: a text match is enough to find them
      query.andWhere('(LOWER(song.title) LIKE :term OR LOWER(song.artists) LIKE :term)', {
        term: `%${term.replace(/[%_]/g, '')}%`,
      });
    }

    query.orderBy('LOWER(song.title)', 'ASC').addOrderBy('song.id', 'ASC');

    const [songs, total] = await Promise.all([
      query.clone().offset(offset).limit(limit).getMany(),
      query.clone().getCount(),
    ]);

    return { items: await this.toTracks(songs), total, offset, limit };
  }

  async toTracks(songs: SongRow[]): Promise<MusicTrack[]> {
    const albumIds = songs.map((song) => song.albumId).filter((id): id is string => !!id);
    const albums = new Map(
      (await this.loadAlbumsById(albumIds)).map((album) => [album.id, album] as const),
    );

    return songs
      .filter((song): song is SongRow & { id: string } => !!song.id)
      .map((song) => {
        const album = song.albumId ? albums.get(song.albumId) : undefined;
        return {
          id: song.id,
          title: song.title,
          artists: song.artists ?? [],
          albumId: song.albumId ?? null,
          albumTitle: album?.title ?? null,
          albumArtists: album ? artistsOf(album) : [],
          coverSrc: album?.coverSrc || song.coverSrc || null,
          year: album?.year || song.year || null,
          duration: song.duration || 0,
          trackNumber: song.trackNumber || 0,
          discNumber: song.discNumber || 0,
          codec: song.codec ?? '',
          hasDolbyAtmos: !!song.hasDolbyAtmos,
          isLossless: isLosslessCodec(song.codec),
        };
      });
  }
}
