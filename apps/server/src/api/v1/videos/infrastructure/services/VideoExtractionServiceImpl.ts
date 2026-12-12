import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import nodePath from 'node:path';
import type { Chapter } from '@seerial/domain';
import type { Response as ExpressResponse } from 'express';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  executeFfmpeg,
  executeFfmpegPipeToStream,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import {
  BadRequestException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { messages } from '@/config/messages';
import logger from '@/utils/logger';
import type { VideoExtractionServicePort } from '../../application/ports/VideoExtractionServicePort';

const videoExtractionLogger = logger.child({ category: 'Video Extraction' });

const THUMBNAIL_CONCURRENCY = 2;
/** Seconds past the chapter start, to skip the black frames and fades that often open it. */
const THUMBNAIL_OFFSET_SECONDS = 1;
/** A thumbnail that failed is not tried again for a while by the requests that do not wait */
const FAILED_RETRY_MS = 10 * 60 * 1000;

interface Generation {
  done: Promise<void>;
  /** Output paths not finished yet: their files may exist half written */
  remaining: Set<string>;
}

/** Generations in progress by video, so simultaneous requests share the work. */
const pendingThumbnails = new Map<string, Generation>();
/** When the generation of each output path last failed */
const failedThumbnails = new Map<string, number>();

/** Second of the video shown in the thumbnail of a plain file */
const FILE_THUMBNAIL_SECONDS = 10;
const FILE_THUMBNAILS_DIR = 'resources/img/thumbnails/extras';

/** Thumbnails of plain files waiting or being generated */
const pendingFileThumbnails = new Set<string>();
let fileThumbnailQueue: Promise<void> = Promise.resolve();

interface ThumbnailJob {
  time: number;
  outputPath: string;
}

async function extractThumbnail(videoPath: string, { time, outputPath }: ThumbnailJob) {
  const run = (seek: number, decoderArgs: string[]) =>
    executeFfmpeg(
      [
        '-nostdin',
        '-threads',
        '1',
        ...decoderArgs,
        '-ss',
        String(seek),
        '-i',
        videoPath,
        '-an',
        '-sn',
        '-dn',
        '-frames:v',
        '1',
        '-vf',
        'scale=480:-2',
        '-y',
        outputPath,
      ],
      { lowPriority: true },
    );

  // Decoding only keyframes takes one frame per chapter instead of everything since the
  // previous keyframe: several times faster, above all on 4K
  await run(time + THUMBNAIL_OFFSET_SECONDS, ['-skip_frame', 'nokey']);
  // No keyframe left after that point (very last chapter): take the exact frame
  if (!fileSystemService.existsSync(outputPath)) await run(time, []);
}

async function extractThumbnails(videoPath: string, jobs: ThumbnailJob[], remaining: Set<string>) {
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      try {
        await extractThumbnail(videoPath, job);
        failedThumbnails.delete(job.outputPath);
      } catch (err) {
        failedThumbnails.set(job.outputPath, Date.now());
        videoExtractionLogger.error(
          { err, outputPath: job.outputPath },
          'Failed to generate chapter thumbnail',
        );
      } finally {
        remaining.delete(job.outputPath);
      }
    }
  };
  await Promise.all(Array.from({ length: THUMBNAIL_CONCURRENCY }, worker));
}

/** Written under another name and renamed when complete: a cached thumbnail is never half done. */
async function generateFileThumbnail(videoPath: string, outputPath: string) {
  const temporaryPath = outputPath.replace(/\.jpg$/, '.tmp.jpg');
  try {
    // Seeking past the end of a shorter video fails: its first frame then
    await extractThumbnail(videoPath, {
      time: FILE_THUMBNAIL_SECONDS,
      outputPath: temporaryPath,
    }).catch(() => undefined);
    if (!fileSystemService.existsSync(temporaryPath)) {
      await extractThumbnail(videoPath, { time: 0, outputPath: temporaryPath });
    }
    await fs.rename(temporaryPath, outputPath);
    failedThumbnails.delete(outputPath);
  } catch (err) {
    failedThumbnails.set(outputPath, Date.now());
    await fs.rm(temporaryPath, { force: true });
    videoExtractionLogger.error({ err, videoPath }, 'Failed to generate file thumbnail');
  }
}

export class VideoExtractionServiceImpl implements VideoExtractionServicePort {
  /**
   * Thumbnails of video files that are not in the library. Each one is generated once and kept on
   * disk; a file that changes gets a new one. Answers at once: the missing ones are generated in
   * the background and marked with `thumbnailPending`.
   */
  public async getFileThumbnails(
    videoPaths: string[],
  ): Promise<{ thumbnailSrc: string; thumbnailPending?: boolean }[]> {
    fileSystemService.createFolder(fileSystemService.getExternalPath(FILE_THUMBNAILS_DIR));

    return Promise.all(
      videoPaths.map(async (videoPath) => {
        const stats = await fs.stat(videoPath).catch(() => null);
        if (!stats) return { thumbnailSrc: '' };

        const hash = crypto
          .createHash('sha1')
          .update(JSON.stringify([videoPath, stats.size, stats.mtimeMs]))
          .digest('hex');
        const relativePath = `${FILE_THUMBNAILS_DIR}/${hash}.jpg`;
        const outputPath = fileSystemService.getExternalPath(relativePath);

        if (!pendingFileThumbnails.has(outputPath)) {
          if (fileSystemService.existsSync(outputPath)) return { thumbnailSrc: relativePath };
          if (Date.now() - (failedThumbnails.get(outputPath) ?? 0) <= FAILED_RETRY_MS) {
            return { thumbnailSrc: '' };
          }

          pendingFileThumbnails.add(outputPath);
          fileThumbnailQueue = fileThumbnailQueue.then(() =>
            generateFileThumbnail(videoPath, outputPath).finally(() =>
              pendingFileThumbnails.delete(outputPath),
            ),
          );
        }

        return { thumbnailSrc: '', thumbnailPending: true };
      }),
    );
  }

  /**
   * Stores a frame of the video as its thumbnail, for the videos without images in TMDb.
   * Returns the relative resource path, empty if it failed.
   */
  public async generateVideoThumbnail(
    videoId: string,
    videoPath: string,
    time: number,
  ): Promise<string> {
    const relativePath = `resources/img/thumbnails/video/${videoId}/frame.jpg`;
    const outputPath = fileSystemService.getExternalPath(relativePath);
    fileSystemService.createFolder(nodePath.dirname(outputPath));

    try {
      await extractThumbnail(videoPath, { time, outputPath });
    } catch (err) {
      videoExtractionLogger.error({ err, outputPath }, 'Failed to generate video thumbnail');
    }

    return fileSystemService.existsSync(outputPath) ? relativePath : '';
  }

  /**
   * Extract video thumbnail and stream it to response
   */
  public async streamVideoThumbnail(
    videoUrl: string,
    time: string,
    res: ExpressResponse,
  ): Promise<void> {
    const timeParam = time || '10';

    if (!videoUrl) {
      throw new BadRequestException(messages.errors.validation.notEnoughParams);
    }

    const videoSrc = videoUrl.startsWith('resources')
      ? fileSystemService.getExternalPath(videoUrl)
      : videoUrl;

    res.setHeader('Content-Type', 'image/jpeg');

    const args = ['-i', videoSrc, '-ss', timeParam, '-frames:v', '1', '-f', 'mjpeg'];

    executeFfmpegPipeToStream(
      args,
      res,
      (err) => {
        videoExtractionLogger.error(err, 'FFMPEG error generating thumbnail');
        if (!res.headersSent) {
          res.status(500).send(messages.errors.server.internal);
        }
      },
      (code) => {
        if (code !== 0) {
          videoExtractionLogger.error({ exitCode: code }, 'FFmpeg error: process exited');
          if (!res.headersSent) {
            res.status(500).send(messages.errors.server.internal);
          }
        }
      },
    );
  }

  /**
   * Extract subtitle track from video and stream it to response
   */
  public async streamVideoSubtitles(
    videoPath: string,
    trackId: number,
    startTime: number,
    res: ExpressResponse,
  ): Promise<void> {
    const trackIdNum = trackId;
    const startTimeNum = startTime || 0;

    if (Number.isNaN(trackIdNum)) {
      throw new BadRequestException(messages.errors.validation.invalidData);
    }

    if (!fileSystemService.existsSync(videoPath)) {
      throw new NotFoundException(messages.errors.notFound.file);
    }

    const hash = crypto
      .createHash('md5')
      .update(videoPath + trackIdNum + startTimeNum)
      .digest('hex');
    const cacheDir = fileSystemService.join(os.tmpdir(), 'video_subs_cache');
    fileSystemService.createFolder(cacheDir);
    const cachedFile = fileSystemService.join(cacheDir, `${hash}.vtt`);

    res.setHeader('Content-Type', 'text/vtt');

    if (await fileSystemService.exists(cachedFile)) {
      fileSystemService.createReadStream(cachedFile).pipe(res);
      return;
    }

    const args: string[] = [];
    if (startTimeNum > 0) {
      args.push('-ss', startTimeNum.toString());
    }
    args.push('-i', videoPath, '-map', `0:s:${trackIdNum}`, '-f', 'webvtt', cachedFile);

    try {
      await executeFfmpeg(args);
      fileSystemService.createReadStream(cachedFile).pipe(res);
    } catch (error) {
      videoExtractionLogger.error(error, 'FFMPEG error generating subtitles');
      if (!res.headersSent) {
        res.status(500).send(messages.errors.server.internal);
      }
    }
  }

  /**
   * Generate chapter thumbnails for a video and store them on disk.
   * Returns chapters with thumbnailSrc populated (relative resource path, empty if it is not there).
   * Only the missing thumbnails are generated. With `wait: false` it answers at once, while they
   * are generated in the background, and marks the ones still to come with `thumbnailPending`.
   */
  public async generateChapterThumbnails(
    videoId: string,
    videoPath: string,
    chapters: Chapter[],
    { wait = true }: { wait?: boolean } = {},
  ): Promise<Chapter[]> {
    if (!chapters.length) return chapters;

    // Sent to clients as a URL parameter: always with forward slashes, also on Windows
    const relativeBase = `resources/img/thumbnails/chapters/${videoId}`;
    const thumbnailsDir = fileSystemService.getExternalPath(relativeBase);
    const outputPaths = chapters.map((_, i) => nodePath.join(thumbnailsDir, `chapter_${i}.jpg`));

    let generation = pendingThumbnails.get(videoId);
    if (!generation) {
      const jobs = chapters
        .map((chapter, i) => ({ time: Number(chapter.time) || 0, outputPath: outputPaths[i] }))
        .filter((job) => !fileSystemService.existsSync(job.outputPath))
        .filter(
          (job) =>
            wait || Date.now() - (failedThumbnails.get(job.outputPath) ?? 0) > FAILED_RETRY_MS,
        );

      if (jobs.length) {
        fileSystemService.createFolder(thumbnailsDir);
        const remaining = new Set(jobs.map((job) => job.outputPath));
        const done = extractThumbnails(videoPath, jobs, remaining).finally(() =>
          pendingThumbnails.delete(videoId),
        );
        generation = { done, remaining };
        pendingThumbnails.set(videoId, generation);
      }
    }
    if (wait) await generation?.done;

    return chapters.map((chapter, i) => {
      const thumbnailPending = generation?.remaining.has(outputPaths[i]) ?? false;
      return {
        ...chapter,
        thumbnailSrc:
          !thumbnailPending && fileSystemService.existsSync(outputPaths[i])
            ? `${relativeBase}/chapter_${i}.jpg`
            : '',
        ...(thumbnailPending && { thumbnailPending }),
      };
    });
  }
}
