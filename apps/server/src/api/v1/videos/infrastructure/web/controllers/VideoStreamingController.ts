import { findThemeMedia } from '@/api/v1/shared/infrastructure/services/artwork/themeMedia';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import jwt from 'jsonwebtoken';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { Body, Controller, Get, Path, Post, Request, Route, Security, Tags } from '@tsoa/runtime';
import {
  fileSystemService,
  moviesRepo,
  seasonsRepo,
  seriesRepo,
  useCases,
  videoProcessingService,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  getExternalSubtitleContentType,
  resolveExternalSubtitlePath,
  EXTERNAL_SUBTITLE_EXTENSIONS,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/externalSubtitles';
import { findMusicExtras } from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import {
  getSystemAllowedPaths,
  sanitizeFilePathWithExtension,
} from '@/api/v1/shared/infrastructure/services/SanitizationService';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { serveFileWithRanges } from '@/api/v1/shared/infrastructure/web/http/RangeFileResponder';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { messages } from '@/config/messages';
import { verifyVideoStreamToken } from '@/middleware/video.middleware';
import { getJwtSecret } from '@/utils/jwt-secret';
import type { StreamUrlDTO, SubtitleUrlDTO, VideoUrlDTO } from '../../../application/dtos/VideoStreamingDTOs';
import type { TranscodeVideoParams } from '../../../application/ports/VideoProcessingServicePort';
import { prepareBackgroundVideo } from '../../services/backgroundVideo';

type AuthenticatedRequest = ExpressRequest & { user?: { id?: string } };
type VideoParamsRequest = ExpressRequest & {
  videoParams: TranscodeVideoParams;
};

@Route('video-streaming')
@Tags('Video Streaming')
export class VideoStreamingController extends Controller {
  private isLoopbackRequest(req?: ExpressRequest): boolean {
    if (!req) return false;
    const ip = req.ip || req.socket?.remoteAddress || '';
    if (!ip) return false;
    if (ip === '::1' || ip === '127.0.0.1') return true;
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.replace('::ffff:', '');
      if (mapped === '127.0.0.1' || mapped.startsWith('127.')) return true;
    }
    return ip.startsWith('127.');
  }

  private async findCollectionExtraPath(
    filePath: string,
    collectionId: string,
    req: ExpressRequest,
  ): Promise<string | null> {
    if (!req.user) return null;
    await AccessControlService.assertAccess(req.user, 'collection', collectionId);

    const normalize = (value: string) => path.resolve(value).toLowerCase();
    const wanted = normalize(filePath);
    const extras = await findMusicExtras(collectionId);
    return extras.find((extra) => normalize(extra.src) === wanted)?.src ?? null;
  }

  private async resolveVideoPath(
    filePath: string,
    localId?: string,
    req?: ExpressRequest,
    collectionId?: string,
  ): Promise<string | null> {
    if (!localId) {
      const normalizedPath = (filePath || '').trim();
      if (!normalizedPath || normalizedPath === 'none') {
        return null;
      }

      // Extras of a music collection are plain files, not library videos: accept the path only
      // when it is one of the extras of a collection the user can read.
      if (collectionId && req?.user) {
        const extraPath = await this.findCollectionExtraPath(normalizedPath, collectionId, req);
        if (extraPath) return extraPath;
      }

      // Prefer known library media paths for any client.
      const getVideoByPathFactory = (useCases as { getVideoByPath?: () => { execute: (filePath: string) => Promise<{ id?: string; fileSrc?: string } | null> } }).getVideoByPath;
      if (typeof getVideoByPathFactory === 'function') {
        const knownVideo = await getVideoByPathFactory().execute(normalizedPath);
        if (knownVideo?.fileSrc) {
          if (knownVideo.id && req?.user) {
            await AccessControlService.assertAccess(req.user, 'video', knownVideo.id);
          }
          return knownVideo.fileSrc;
        }
      } else {
        // Compatibility fallback for test/mocked environments missing this use case.
        return normalizedPath;
      }

      // Keep desktop local-file playback working when the request is local.
      if (this.isLoopbackRequest(req)) {
        return normalizedPath;
      }

      return null;
    }

    const movie = moviesRepo?.findById ? await moviesRepo.findById(localId) : null;
    if (movie) {
      if (req?.user) await AccessControlService.assertAccess(req.user, 'movie', localId);
      const file = await findThemeMedia('movie', movie, 'video');
      if (file) return file;
    }

    const season = seasonsRepo?.findById ? await seasonsRepo.findById(localId, 'few') : null;
    if (season) {
      if (req?.user) await AccessControlService.assertAccess(req.user, 'season', localId);
      const file = await findThemeMedia('season', season, 'video');
      if (file) return file;
    }

    const series = seriesRepo?.findById ? await seriesRepo.findById(localId, 'few') : null;
    if (series) {
      if (req?.user) await AccessControlService.assertAccess(req.user, 'series', localId);
      const file = await findThemeMedia('series', series, 'video');
      if (file) return file;
    }

    // Legacy fallback: resources/videos/{localId}
    const localFolder = fileSystemService.getExternalPath(
      fileSystemService.join('resources', 'videos', localId),
    );

    if (!(await fileSystemService.isFolder(localFolder))) {
      return null;
    }

    const [resolvedPath] = await fileSystemService.getValidVideoFiles(localFolder);

    return resolvedPath ?? null;
  }

  private getStreamingResponse(req: ExpressRequest): ExpressResponse {
    if (!req.res) {
      throw new Error('Streaming response object is not available');
    }

    return req.res;
  }

  /**
   * Generate a JWT-signed URL for video streaming with transcoding
   */
  @Post('transcoded-url')
  @Security('cookieAuth')
  public async getStreamUrl(
    @Body() body: StreamUrlDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<string>> {
    const userId = (req as AuthenticatedRequest).user?.id as string;

    const { filePath, start, audio, quality, bitrate, expiresIn } = body;
    const resolvedPath = await this.resolveVideoPath(filePath, undefined, req);

    if (!resolvedPath) {
      return ApiResponse.success('', messages.success.fetch);
    }

    const jwtSecret = getJwtSecret();
    const token = jwt.sign(
      {
        userId,
        path: resolvedPath,
        start: start || 0,
        audio: audio || 0,
        quality: quality || '0',
        bitrate: bitrate || 0,
      },
      jwtSecret,
      { expiresIn: (expiresIn ?? '2m') as jwt.SignOptions['expiresIn'] },
    );

    const params = new URLSearchParams({ token });
    const url = `/video-streaming/transcoded?${params.toString()}`;

    return ApiResponse.success(url, messages.success.fetch);
  }

  /**
   * Generate a JWT-signed URL for direct video streaming
   */
  @Post('passthrough-url')
  @Security('cookieAuth')
  public async getVideoUrl(
    @Body() body: VideoUrlDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<string | null>> {
    const userId = (req as AuthenticatedRequest).user?.id as string;
    const { filePath, localId, collectionId, expiresIn } = body;

    let path = await this.resolveVideoPath(filePath, localId, req, collectionId);

    if (!path) {
      return ApiResponse.success(null, messages.success.fetch);
    }

    // A localId asks for a background video
    const background = localId ? await prepareBackgroundVideo(path) : null;
    path = background?.path ?? path;

    const token = jwt.sign(
      {
        userId,
        path,
      },
      getJwtSecret(),
      { expiresIn: (expiresIn ?? '2m') as jwt.SignOptions['expiresIn'] },
    );

    const params = new URLSearchParams({ token });
    // Picture without the side bars of the file, for the player to crop them
    if (background?.aspect) params.set('aspect', background.aspect.toFixed(4));
    const url = `/video-streaming/passthrough?${params.toString()}`;

    return ApiResponse.success(url, messages.success.fetch);
  }

  /**
   * Generate a JWT-signed URL for a subtitle file next to a video (see the `externalFile` of its
   * subtitle tracks), for players that load it on their own, like mpv.
   */
  @Post('subtitle-url')
  @Security('cookieAuth')
  public async getSubtitleUrl(
    @Body() body: SubtitleUrlDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<string | null>> {
    const userId = (req as AuthenticatedRequest).user?.id as string;
    const { videoId, file, expiresIn } = body;

    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'video', videoId);
    const video = await useCases.getVideoById().execute(videoId);
    // Only the subtitle files found next to the video: never any other file of the folder
    const subtitlePath =
      video?.fileSrc && file ? await resolveExternalSubtitlePath(video.fileSrc, file) : null;

    if (!subtitlePath) {
      return ApiResponse.success(null, messages.success.fetch);
    }

    const token = jwt.sign({ userId, path: subtitlePath }, getJwtSecret(), {
      expiresIn: (expiresIn ?? '2m') as jwt.SignOptions['expiresIn'],
    });

    // The name ends the path so that players can tell the format by its extension
    const params = new URLSearchParams({ token });
    return ApiResponse.success(
      `/video-streaming/subtitle/${encodeURIComponent(path.basename(subtitlePath))}?${params.toString()}`,
      messages.success.fetch,
    );
  }

  /**
   * Download a subtitle file next to a video (signed URL from `subtitle-url`)
   * @param _name Name of the file, only there for the players that read the format from the URL
   */
  @Get('subtitle/{_name}')
  public async streamSubtitleFile(
    @Path() _name: string,
    @Request() req: ExpressRequest,
  ): Promise<void> {
    const res = this.getStreamingResponse(req);

    await new Promise<void>((resolve, reject) => {
      verifyVideoStreamToken(req, res, (err?: unknown) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const subtitlePath = sanitizeFilePathWithExtension(
      String(req.videoParams?.path ?? ''),
      EXTERNAL_SUBTITLE_EXTENSIONS,
      getSystemAllowedPaths(),
      true,
    );
    const stat = fileSystemService.getFileStatsSync(subtitlePath);
    if (!stat) {
      throw new NotFoundException(messages.errors.notFound.file);
    }

    serveFileWithRanges({
      req,
      res,
      size: stat.size,
      contentType: getExternalSubtitleContentType(subtitlePath),
      open: (range) => fileSystemService.createReadStream(subtitlePath, range) as Readable,
    });
  }

  /**
   * Stream video with transcoding on the fly
   */
  @Get('transcoded')
  public async streamVideo(@Request() req: ExpressRequest): Promise<void> {
    const res = this.getStreamingResponse(req);

    // Apply video stream token verification middleware manually
    await new Promise<void>((resolve, reject) => {
      const middleware = verifyVideoStreamToken;
      middleware(req, res, (err?: unknown) => {
        if (err) reject(err);
        else resolve();
      });
    });

    videoProcessingService.transcodeAndStreamVideo((req as VideoParamsRequest).videoParams, res);
  }

  /**
   * Stream video file directly (passthrough) with range support
   */
  @Get('passthrough')
  public async streamVideoFile(@Request() req: ExpressRequest): Promise<void> {
    const res = this.getStreamingResponse(req);

    // Apply video stream token verification middleware manually
    await new Promise<void>((resolve, reject) => {
      const middleware = verifyVideoStreamToken;
      middleware(req, res, (err?: unknown) => {
        if (err) reject(err);
        else resolve();
      });
    });

    videoProcessingService.streamDirectVideoFile(req, res);
  }
}
