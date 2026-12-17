import { AlbumFileSyncService } from '@/api/v1/albums/application/services/AlbumFileSyncService';
import type { AlbumsRepositoryPort } from '@/api/v1/albums/application/ports/AlbumsRepositoryPort';
import type { ArtistsRepositoryPort } from '@/api/v1/artists/application/ports/ArtistsRepositoryPort';
import type { PlayListRepositoryPort } from '@/api/v1/playlists/application/ports/PlayListRepositoryPort';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';
import { syncContentImages } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { messages } from '@/config/messages';
import logger from '@/utils/logger';
import type { Song } from '../../domain/Song';
import type { SongsRepositoryPort } from '../ports/SongsRepositoryPort';
import { SongCoverService } from '../services/SongCoverService';
import { SongFileSyncService } from '../services/SongFileSyncService';

/**
 * Reads again the tags and the embedded pictures of the files of a song, an album or a playlist.
 * It only updates what is stored: no song is created or removed, so the order of a playlist stays.
 */
export class RefreshMusicMetadataUseCase {
  private readonly songFileSync: SongFileSyncService;
  private readonly songCovers: SongCoverService;
  private readonly albumFileSync: AlbumFileSyncService;

  constructor(
    private readonly fileSystemService: FileSystemServicePort,
    private readonly songsRepo: SongsRepositoryPort,
    private readonly albumsRepo: AlbumsRepositoryPort,
    artistsRepo: ArtistsRepositoryPort,
    private readonly playlistRepo: PlayListRepositoryPort,
    private readonly notificationService: NotificationServicePort,
  ) {
    this.songFileSync = new SongFileSyncService(fileSystemService, songsRepo);
    this.songCovers = new SongCoverService(fileSystemService, songsRepo);
    this.albumFileSync = new AlbumFileSyncService(albumsRepo, artistsRepo);
  }

  async song(id: string): Promise<void> {
    const song = await this.songsRepo.findById(id);
    if (!song) throw new NotFoundException(messages.errors.notFound.song);

    await this.refreshSongs([song]);
    const album = song.albumId ? await this.albumsRepo.findById(song.albumId, false) : null;
    if (album) this.notificationService.mutateLibrary(album.libraryId);
  }

  async album(id: string): Promise<void> {
    const album = await this.albumsRepo.findById(id, false);
    if (!album) throw new NotFoundException(messages.errors.notFound.album);

    const songs = await this.songsRepo.findByAlbum(id);
    const files = await this.refreshSongs(songs);
    await syncContentImages('album', id);
    await this.albumFileSync.sync(id, files.sort(), { fileChanged: false, force: true });
    this.notificationService.mutateLibrary(album.libraryId);
  }

  async playlist(id: string): Promise<void> {
    const playList = await this.playlistRepo.findById(id);
    if (!playList) throw new NotFoundException(messages.errors.notFound.playlist);

    await this.refreshSongs(playList.songs ?? []);
    await syncContentImages('playlist', id);
    if (playList.libraryId) this.notificationService.mutateLibrary(playList.libraryId);
  }

  /** Returns the files that were there to be read */
  private async refreshSongs(listed: Song[]): Promise<string[]> {
    const songs: Song[] = [];
    for (const item of listed) {
      // As stored: a song listed in a playlist carries the cover and the year of its album
      const song = item.id ? await this.songsRepo.findById(item.id) : null;
      if (song && (await this.fileSystemService.isFile(song.fileSrc))) songs.push(song);
    }

    const files = songs.map((song) => song.fileSrc);
    const companions = await this.songFileSync.findCompanions(files);

    for (const song of songs) {
      try {
        const synced = await this.songFileSync.sync(
          song.fileSrc,
          companions.get(song.fileSrc),
          () => ({}),
          { force: true },
        );
        if (synced?.id && !synced.albumId) {
          // Looked for again even if the file had no picture, or had one already saved
          await this.songCovers.sync({ ...synced, coverSrc: null });
        }
      } catch (error) {
        logger.error({ error, file: song.fileSrc }, 'Failed to refresh the metadata of the song');
      }
    }

    return files;
  }
}
