import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import { extractEmbeddedCover } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/embeddedCover';
import type { Song } from '../../domain/Song';
import type { SongsRepositoryPort } from '../ports/SongsRepositoryPort';

type ExtractCover = (audioPath: string, destination: string) => Promise<boolean>;

/**
 * Songs without album (folder playlists) have no album cover to show, so each one keeps the
 * picture embedded in its own file.
 */
export class SongCoverService {
  constructor(
    private readonly fileSystemService: FileSystemServicePort,
    private readonly songsRepo: SongsRepositoryPort,
    private readonly extractCover: ExtractCover = extractEmbeddedCover,
  ) {}

  async sync(song: Song): Promise<void> {
    // '' means the file was already checked and has no picture
    if (!song.id || song.albumId || song.coverSrc === '') return;

    const folder = this.fileSystemService.getExternalPath('resources/img/songs');
    // The file time is part of the name so clients don't keep showing a replaced picture
    const destination = this.fileSystemService.join(
      folder,
      `${song.id}-${song.fileModifiedAt ?? 0}.jpg`,
    );
    const previous = song.coverSrc;
    if (previous === destination && this.fileSystemService.existsSync(destination)) return;

    this.fileSystemService.createFolder(folder);
    const found = await this.extractCover(song.fileSrc, destination);
    await this.songsRepo.update(song.id, { coverSrc: found ? destination : '' });

    if (previous && previous !== destination) this.fileSystemService.deleteFile(previous);
  }
}
