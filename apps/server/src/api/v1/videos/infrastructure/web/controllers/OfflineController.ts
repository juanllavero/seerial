import fs from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import {
  Body,
  Controller,
  Delete,
  Get,
  Path,
  Post,
  Request,
  Route,
  Security,
  Tags,
} from '@tsoa/runtime';
import type { Request as ExpressRequest } from 'express';
import jwt from 'jsonwebtoken';
import {
  fileSystemService,
  offlineMediaService,
  useCases,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import {
  ForbiddenException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { serveFileWithRanges } from '@/api/v1/shared/infrastructure/web/http/RangeFileResponder';
import { messages } from '@/config/messages';
import { getJwtSecret } from '@/utils/jwt-secret';
import type {
  OfflineFileDTO,
  OfflineOptionDTO,
  OfflineRequestDTO,
} from '../../../application/dtos/OfflineDTOs';
import type { OfflineJob } from '../../../application/ports/OfflineMediaServicePort';

const URL_LIFETIME = '24h';
/** Marks the tokens of this route: a streaming token is not one */
const PURPOSE = 'offline-file';

type OfflineUser = { id: string; allowDownloads?: boolean; allowVideoTranscoding?: boolean };

function requireDownloader(req: ExpressRequest): OfflineUser {
  const user = AccessControlService.requireUser(req);
  const downloader = req.user as unknown as OfflineUser;
  if (!AccessControlService.isAdmin(user) && !downloader.allowDownloads) {
    throw new ForbiddenException('Downloads are not allowed for this user');
  }
  return downloader;
}

function fileUrl(userId: string, file: string): string {
  const token = jwt.sign({ userId, path: file, purpose: PURPOSE }, getJwtSecret(), {
    expiresIn: URL_LIFETIME,
  });
  return `/offline/file?${new URLSearchParams({ token }).toString()}`;
}

function originalFile(userId: string, file: string): OfflineFileDTO {
  return {
    jobId: null,
    status: 'ready',
    progress: 1,
    url: fileUrl(userId, file),
    size: fs.statSync(file).size,
    extension: path.extname(file).slice(1).toLowerCase(),
    tracks: {},
  };
}

function jobFile(userId: string, job: OfflineJob): OfflineFileDTO {
  return {
    jobId: job.id,
    status: job.status,
    progress: job.progress,
    url: job.file ? fileUrl(userId, job.file) : null,
    size: job.size,
    extension: 'mkv',
    tracks: job.tracks,
  };
}

/** Files for the clients that keep content to play it without connection. */
@Route('offline')
@Tags('Offline')
export class OfflineController extends Controller {
  private async videoFile(videoId: string, req: ExpressRequest): Promise<string> {
    await AccessControlService.assertAccess(
      AccessControlService.requireUser(req),
      'video',
      videoId,
    );
    const video = await useCases.getVideoById().execute(videoId);
    if (!video?.fileSrc || !fileSystemService.existsSync(video.fileSrc)) {
      throw new NotFoundException(messages.errors.notFound.video);
    }
    return video.fileSrc;
  }

  /** Qualities a video can be downloaded in, with their sizes */
  @Get('videos/{videoId}/options')
  @Security('cookieAuth')
  public async getOptions(
    @Path() videoId: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<OfflineOptionDTO[]>> {
    const user = requireDownloader(req);
    const options = await offlineMediaService.getOptions(await this.videoFile(videoId, req));
    const allowed =
      user.allowVideoTranscoding === false
        ? options.filter((option) => option.quality === 'original')
        : options;
    return ApiResponse.success(allowed, messages.success.fetch);
  }

  /** Ask for a video: the original right away, a converted one as a job */
  @Post('videos/{videoId}')
  @Security('cookieAuth')
  public async requestVideo(
    @Path() videoId: string,
    @Body() body: OfflineRequestDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<OfflineFileDTO>> {
    const user = requireDownloader(req);
    const file = await this.videoFile(videoId, req);
    if (body.quality === 'original') {
      return ApiResponse.success(originalFile(user.id, file), messages.success.fetch);
    }
    if (user.allowVideoTranscoding === false) {
      throw new ForbiddenException('Video transcoding is not allowed for this user');
    }
    const job = await offlineMediaService.createJob(user.id, file, body.quality);
    return ApiResponse.success(jobFile(user.id, job), messages.success.fetch);
  }

  @Get('jobs/{jobId}')
  @Security('cookieAuth')
  public async getJob(
    @Path() jobId: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<OfflineFileDTO>> {
    const user = requireDownloader(req);
    const job = offlineMediaService.getJob(jobId, user.id);
    return ApiResponse.success(jobFile(user.id, job), messages.success.fetch);
  }

  /** Cancel a conversion, or remove its file once downloaded */
  @Delete('jobs/{jobId}')
  @Security('cookieAuth')
  public async deleteJob(
    @Path() jobId: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<boolean>> {
    offlineMediaService.deleteJob(jobId, requireDownloader(req).id);
    return ApiResponse.success(true, messages.success.fetch);
  }

  /** The original file of a song */
  @Post('songs/{songId}')
  @Security('cookieAuth')
  public async requestSong(
    @Path() songId: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<OfflineFileDTO>> {
    const user = requireDownloader(req);
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'song', songId);
    const song = await useCases.getSongById().execute(songId);
    if (!song?.fileSrc || !fileSystemService.existsSync(song.fileSrc)) {
      throw new NotFoundException(messages.errors.notFound.file);
    }
    return ApiResponse.success(originalFile(user.id, song.fileSrc), messages.success.fetch);
  }

  /** Download of a signed URL, resumable with ranges */
  @Get('file')
  public async downloadFile(@Request() req: ExpressRequest): Promise<void> {
    const res = req.res;
    if (!res) throw new Error('Streaming response object is not available');

    let file: string;
    try {
      const claims = jwt.verify(String(req.query.token), getJwtSecret()) as {
        path?: string;
        purpose?: string;
      };
      if (claims.purpose !== PURPOSE || !claims.path) throw new Error('Wrong token');
      file = claims.path;
    } catch {
      throw new ForbiddenException(messages.errors.token.invalid);
    }

    const stat = fileSystemService.getFileStatsSync(file);
    if (!stat) throw new NotFoundException(messages.errors.notFound.file);
    serveFileWithRanges({
      req,
      res,
      size: stat.size,
      contentType: 'application/octet-stream',
      headers: { 'Cache-Control': 'no-store, no-transform' },
      open: (range) => fs.createReadStream(file, range) as Readable,
    });
  }
}
