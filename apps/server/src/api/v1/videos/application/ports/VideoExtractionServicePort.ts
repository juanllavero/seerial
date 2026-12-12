import type { Chapter } from '@seerial/domain';
import type { Response as ExpressResponse } from 'express';

export interface VideoExtractionServicePort {
  streamVideoThumbnail(videoUrl: string, time: string, res: ExpressResponse): Promise<void>;
  streamVideoSubtitles(
    videoPath: string,
    trackId: number,
    startTime: number,
    res: ExpressResponse,
  ): Promise<void>;
  getFileThumbnails(
    videoPaths: string[],
  ): Promise<{ thumbnailSrc: string; thumbnailPending?: boolean }[]>;
  generateVideoThumbnail(videoId: string, videoPath: string, time: number): Promise<string>;
  generateChapterThumbnails(
    videoId: string,
    videoPath: string,
    chapters: Chapter[],
    options?: { wait?: boolean },
  ): Promise<Chapter[]>;
}
