import { stat } from 'node:fs/promises';
import { In } from 'typeorm';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { getMediaInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/mediaInfo';
import { UserVideoPreferenceModel } from '@/api/v1/users/infrastructure/persistence/models/UserVideoPreferenceModel';
import logger from '@/utils/logger';
import { VideoModel } from '../../infrastructure/persistence/models/VideoModel';

const syncLogger = logger.child({ category: 'Video File Sync' });

/** SQLite limits the number of parameters of a query */
const CHUNK_SIZE = 500;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Keeps the data a video takes from its file (tracks, chapters, duration) up to date when the file
 * is replaced. Everything else stays: the id, and with it the watch progress.
 */
export class VideoFileSyncService {
  /**
   * @param force Reads the files again even if they look the same
   * @returns How many videos were read again
   */
  async syncFiles(files: string[], { force = false }: { force?: boolean } = {}): Promise<number> {
    let refreshed = 0;
    for (let i = 0; i < files.length; i += CHUNK_SIZE) {
      const videos = await VideoModel.find({
        where: { fileSrc: In(files.slice(i, i + CHUNK_SIZE)) },
      });
      for (const video of videos) {
        try {
          if (await this.syncVideo(video, force)) refreshed++;
        } catch (error) {
          syncLogger.warn({ error, file: video.fileSrc }, 'Failed to check the file of the video');
        }
      }
    }
    return refreshed;
  }

  private async syncVideo(video: VideoModel, force: boolean): Promise<boolean> {
    // A file that is not there (disconnected drive) says nothing about the video
    const stats = await stat(video.fileSrc).catch(() => null);
    if (!stats?.isFile()) return false;

    const fingerprint = { fileSize: stats.size, fileModifiedAt: Math.floor(stats.mtimeMs) };
    const known = video.fileModifiedAt !== null && video.fileModifiedAt !== undefined;
    const changed =
      known &&
      (video.fileModifiedAt !== fingerprint.fileModifiedAt || video.fileSize !== fingerprint.fileSize);

    if (!changed && !force) {
      // Videos scanned before their file was tracked, and the new ones
      if (!known) await VideoModel.update(video.id, fingerprint);
      return false;
    }

    // Not saved when the file can't be read (still being copied): the next scan tries again
    const info = await getMediaInfo(video.fileSrc);
    if (!info) return false;

    // The chosen tracks are positions in the lists: they mean nothing with other lists
    const otherTracks =
      !same(info.audioTracks, video.audioTracks) || !same(info.subtitleTracks, video.subtitleTracks);

    await VideoModel.update(video.id, {
      ...fingerprint,
      mediaInfo: info.mediaInfo,
      videoTracks: info.videoTracks,
      subtitleTracks: info.subtitleTracks,
      audioTracks: info.audioTracks,
      chapters: info.chapters,
      runtime: info.duration,
      ...(otherTracks && {
        selectedAudioTrack: null as unknown as undefined,
        selectedSubtitleTrack: null as unknown as undefined,
      }),
    } as Parameters<typeof VideoModel.update>[1]);

    if (otherTracks) await UserVideoPreferenceModel.delete({ videoId: video.id });
    if (changed) {
      // The pictures of the chapters are frames of the previous file
      fileSystemService.deleteFolder(
        fileSystemService.getExternalPath(`resources/img/thumbnails/chapters/${video.id}`),
      );
    }

    syncLogger.info({ videoId: video.id, file: video.fileSrc }, 'Video file read again');
    return true;
  }
}

export const videoFileSyncService = new VideoFileSyncService();
