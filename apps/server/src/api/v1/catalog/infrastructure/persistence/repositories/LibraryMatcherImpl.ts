import {
  type CatalogAlbum,
  type CatalogArtist,
  type CatalogTrack,
  LibraryTypes,
} from '@seerial/domain';
import { In } from 'typeorm';
import { AlbumArtistModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumArtistModel';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import type { LibraryMatcherPort } from '../../../application/ports/LibraryMatcherPort';
import {
  artistKey,
  SAME_SONG_DURATION_TOLERANCE_S,
  titleKey,
} from '../../../application/services/TitleMatching';
import { CatalogLinkModel } from '../models/CatalogLinkModel';

/** The index is rebuilt at most this often (searches are frequent, library changes are not) */
const INDEX_TTL_MS = 60_000;

interface IndexedSong {
  id: string;
  libraryId: string;
  albumId: string;
  duration: number;
}

interface LibraryIndex {
  builtAt: number;
  /** `title|artist` → songs */
  songs: Map<string, IndexedSong[]>;
  songLibrary: Map<string, string>;
  /** `album|artist` → album */
  albums: Map<string, { id: string; libraryId: string }>;
  /** artist → artist */
  artists: Map<string, { id: string; name: string; libraryIds: Set<string> }>;
}

const allowed = (libraryId: string, allowedLibraryIds: string[] | null) =>
  allowedLibraryIds === null || allowedLibraryIds.includes(libraryId);

export class LibraryMatcherImpl implements LibraryMatcherPort {
  private index: LibraryIndex | null = null;
  private building: Promise<LibraryIndex> | null = null;

  invalidate(): void {
    this.index = null;
  }

  private async getIndex(): Promise<LibraryIndex> {
    if (this.index && Date.now() - this.index.builtAt < INDEX_TTL_MS) return this.index;
    if (!this.building) {
      this.building = this.build().finally(() => {
        this.building = null;
      });
    }
    this.index = await this.building;
    return this.index;
  }

  private async build(): Promise<LibraryIndex> {
    const libraries = await LibraryModel.find({
      where: { type: LibraryTypes.MUSIC },
      select: { id: true },
    });
    const libraryIds = libraries.map((library) => library.id);
    const index: LibraryIndex = {
      builtAt: Date.now(),
      songs: new Map(),
      songLibrary: new Map(),
      albums: new Map(),
      artists: new Map(),
    };
    if (libraryIds.length === 0) return index;

    const albums = await AlbumModel.find({
      where: { libraryId: In(libraryIds) },
      select: { id: true, title: true, libraryId: true },
    });
    const albumLibrary = new Map(albums.map((album) => [album.id, album.libraryId] as const));

    const relations = await AlbumArtistModel.find({ relations: ['artist'] });
    const albumArtists = new Map<string, string[]>();
    for (const relation of relations) {
      const libraryId = albumLibrary.get(relation.albumId);
      if (!libraryId || !relation.artist) continue;
      albumArtists.set(relation.albumId, [
        ...(albumArtists.get(relation.albumId) ?? []),
        relation.artist.name,
      ]);

      const key = artistKey(relation.artist.name);
      const entry = index.artists.get(key) ?? {
        id: relation.artist.id,
        name: relation.artist.name,
        libraryIds: new Set<string>(),
      };
      entry.libraryIds.add(libraryId);
      index.artists.set(key, entry);
    }

    for (const album of albums) {
      for (const artist of albumArtists.get(album.id) ?? []) {
        index.albums.set(`${titleKey(album.title)}|${artistKey(artist)}`, {
          id: album.id,
          libraryId: album.libraryId,
        });
      }
    }

    const songs = await SongModel.find({
      select: { id: true, title: true, artists: true, duration: true, albumId: true },
    });
    for (const song of songs) {
      const libraryId = song.albumId ? albumLibrary.get(song.albumId) : undefined;
      if (!song.albumId || !libraryId) continue;
      index.songLibrary.set(song.id, libraryId);
      const names = song.artists?.length
        ? song.artists
        : (albumArtists.get(song.albumId) ?? []);
      for (const name of names) {
        const key = `${titleKey(song.title)}|${artistKey(name)}`;
        index.songs.set(key, [
          ...(index.songs.get(key) ?? []),
          { id: song.id, libraryId, albumId: song.albumId, duration: song.duration || 0 },
        ]);
      }
    }

    return index;
  }

  async matchTracks<T extends CatalogTrack>(
    tracks: T[],
    allowedLibraryIds: string[] | null,
  ): Promise<T[]> {
    if (tracks.length === 0) return tracks;
    const index = await this.getIndex();
    const links = await CatalogLinkModel.find({
      where: { catalogTrackId: In(tracks.map((track) => track.id)) },
    });
    const linked = new Map(links.map((link) => [link.catalogTrackId, link.songId] as const));

    return tracks.map((track) => {
      const linkedSong = linked.get(track.id);
      if (linkedSong && allowed(index.songLibrary.get(linkedSong) ?? '', allowedLibraryIds)) {
        return { ...track, libraryMatch: { songId: linkedSong } };
      }

      for (const artist of track.artists) {
        const candidates =
          index.songs.get(`${titleKey(track.title)}|${artistKey(artist.name)}`) ?? [];
        const match = candidates.find(
          (song) =>
            allowed(song.libraryId, allowedLibraryIds) &&
            (!track.duration ||
              !song.duration ||
              Math.abs(song.duration - track.duration) <= SAME_SONG_DURATION_TOLERANCE_S),
        );
        if (match) return { ...track, libraryMatch: { songId: match.id } };
      }
      return { ...track, libraryMatch: null };
    });
  }

  async findAlbumSongs(song: { title: string; artists?: string[]; duration?: number }) {
    const index = await this.getIndex();
    const title = titleKey(song.title);
    const difference = (candidate: IndexedSong) =>
      Math.abs(candidate.duration - (song.duration || 0));

    const candidates = (song.artists ?? []).flatMap(
      (artist) => index.songs.get(`${title}|${artistKey(artist)}`) ?? [],
    );
    return [...new Map(candidates.map((candidate) => [candidate.id, candidate])).values()]
      .sort((a, b) => difference(a) - difference(b))
      .map(({ id, albumId }) => ({ songId: id, albumId }));
  }

  async matchAlbums<T extends CatalogAlbum>(
    albums: T[],
    allowedLibraryIds: string[] | null,
  ): Promise<T[]> {
    if (albums.length === 0) return albums;
    const index = await this.getIndex();
    return albums.map((album) => {
      const match = index.albums.get(`${titleKey(album.title)}|${artistKey(album.artist.name)}`);
      return {
        ...album,
        libraryMatch:
          match && allowed(match.libraryId, allowedLibraryIds) ? { albumId: match.id } : null,
      };
    });
  }

  async matchArtists<T extends CatalogArtist>(
    artists: T[],
    allowedLibraryIds: string[] | null,
  ): Promise<T[]> {
    if (artists.length === 0) return artists;
    const index = await this.getIndex();
    return artists.map((artist) => {
      const match = index.artists.get(artistKey(artist.name));
      const visible = match && [...match.libraryIds].some((id) => allowed(id, allowedLibraryIds));
      return { ...artist, libraryMatch: visible && match ? { artistId: match.id } : null };
    });
  }

  async getLibraryArtistNames(allowedLibraryIds: string[] | null): Promise<string[]> {
    const index = await this.getIndex();
    return [...index.artists.values()]
      .filter((artist) => [...artist.libraryIds].some((id) => allowed(id, allowedLibraryIds)))
      .map((artist) => artist.name);
  }
}
