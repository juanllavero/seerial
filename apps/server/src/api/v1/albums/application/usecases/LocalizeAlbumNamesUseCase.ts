import type { ArtistsRepositoryPort } from '@/api/v1/artists/application/ports/ArtistsRepositoryPort';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';
import type { SongsRepositoryPort } from '@/api/v1/songs/application/ports/SongsRepositoryPort';
import logger from '@/utils/logger';
import type { AlbumsRepositoryPort } from '../ports/AlbumsRepositoryPort';
import type { MusicMetadataPort } from '../ports/MusicMetadataPort';
import { isSameArtist } from '../services/albumMatching';

const localizeLogger = logger.child({ category: 'Music names' });

/** Scripts whose texts are replaced by the international name of the catalogs */
const ASIAN_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export const hasAsianScript = (text: string | null | undefined): boolean =>
  !!text && ASIAN_SCRIPT.test(text);

/** The catalog name has to be an improvement: different, and not in those scripts as well */
const better = (current: string, international: string) =>
  hasAsianScript(current) &&
  !!international &&
  !hasAsianScript(international) &&
  current !== international;

/**
 * Gives the album, its songs and its artist the name that the catalogs use for the whole world
 * ("Hologram", not "ホログラム") when the files write them in Japanese, Korean or Chinese. The
 * release is recognized by the duration of its songs. It is tried once per album.
 */
export class LocalizeAlbumNamesUseCase {
  constructor(
    private albumsRepo: AlbumsRepositoryPort,
    private songsRepo: SongsRepositoryPort,
    private artistsRepo: ArtistsRepositoryPort,
    private provider: MusicMetadataPort,
    private notifications: NotificationServicePort,
  ) {}

  /** Albums being looked up: the same one is not asked twice at the same time */
  private readonly running = new Set<string>();

  /** Returns true when something changed. A failed request is tried again the next time. */
  async execute(albumId: string): Promise<boolean> {
    if (this.running.has(albumId)) return false;
    this.running.add(albumId);
    try {
      return await this.localize(albumId);
    } finally {
      this.running.delete(albumId);
    }
  }

  private async localize(albumId: string): Promise<boolean> {
    const album = await this.albumsRepo.findById(albumId);
    if (!album || album.namesLocalizedAt) return false;

    const artists = album.albumArtists?.map((entry) => entry.artist.name) ?? [];
    const songs = album.songs ?? [];
    const needed =
      hasAsianScript(album.title) ||
      artists.some(hasAsianScript) ||
      songs.some((song) => hasAsianScript(song.title) || song.artists.some(hasAsianScript));
    if (!needed) return false;

    const names = await this.provider.findInternationalNames({
      artists,
      year: album.year ?? '',
      tracks: songs.map((song) => ({
        id: song.id ?? '',
        discNumber: song.discNumber,
        trackNumber: song.trackNumber,
        duration: song.duration,
      })),
    });

    let changed = false;
    if (names) {
      const albumChanges = better(album.title, names.albumTitle) ? { title: names.albumTitle } : {};
      changed = Object.keys(albumChanges).length > 0;
      await this.albumsRepo.update(albumId, {
        ...albumChanges,
        namesLocalizedAt: new Date().toISOString(),
      });

      const renamedSongs = await this.renameSongs(album.songs ?? [], names.tracks);
      const renamedArtist = await this.renameArtist(album, names.artist);
      await this.renameSongArtists(album.songs ?? [], names.artist, renamedArtist);
      changed = changed || renamedSongs || renamedArtist;
    } else {
      // Not in the catalog: it is not searched again
      await this.albumsRepo.update(albumId, { namesLocalizedAt: new Date().toISOString() });
    }

    localizeLogger.info(
      { albumId, title: album.title, found: !!names, changed },
      'Names of the album looked up',
    );

    const updated = await this.albumsRepo.findById(albumId);
    if (updated) this.notifications.mutateAlbum(updated);
    return changed;
  }

  private async renameSongs(
    songs: { id?: string; title: string }[],
    tracks: { id: string; title: string }[],
  ): Promise<boolean> {
    let changed = false;
    for (const track of tracks) {
      const song = songs.find((entry) => entry.id === track.id);
      if (song?.id && better(song.title, track.title)) {
        await this.songsRepo.update(song.id, { title: track.title });
        changed = true;
      }
    }
    return changed;
  }

  /** Renames the artist, or joins the album to the one that already has that name */
  private async renameArtist(
    album: NonNullable<Awaited<ReturnType<AlbumsRepositoryPort['findById']>>>,
    found: { localName: string; name: string },
  ): Promise<boolean> {
    const artist = album.albumArtists?.find((entry) =>
      isSameArtist(entry.artist.name, [found.localName]),
    )?.artist;
    if (!artist || !better(artist.name, found.name)) return false;

    const existing = await this.artistsRepo.getByName(found.name);
    if (!existing || existing.id === artist.id) {
      await this.artistsRepo.update(artist.id, { name: found.name });
      return true;
    }

    await this.albumsRepo.addArtistToAlbum(existing.id, album.id);
    await this.albumsRepo.removeArtistFromAlbum(artist.id, album.id);
    // Without albums it is left over (the others of the artist join the existing one when they are seen)
    if ((await this.albumsRepo.findIdsByArtist(artist.id)).length === 0) {
      await this.artistsRepo.delete(artist.id);
    }
    return true;
  }

  private async renameSongArtists(
    songs: { id?: string; artists: string[] }[],
    found: { localName: string; name: string },
    renamed: boolean,
  ): Promise<void> {
    if (!renamed) return;
    for (const song of songs) {
      if (!song.id || !song.artists.some((name) => name === found.localName)) continue;
      await this.songsRepo.update(song.id, {
        artists: song.artists.map((name) => (name === found.localName ? found.name : name)),
      });
    }
  }
}
