import type { ExtrasOwner, SubtitleFile } from '@seerial/domain';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { pipeline, Readable } from 'node:stream';
import {
  Body,
  Controller,
  Delete,
  Get,
  Path,
  Post,
  Put,
  Query,
  Request,
  Route,
  Security,
  Tags,
} from '@tsoa/runtime';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import jwt from 'jsonwebtoken';
import {
  fileSystemService,
  moviesRepo,
  seasonsRepo,
  seriesRepo,
  useCases,
  videoProcessingService,
  videoTranscodingService,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  EXTERNAL_SUBTITLE_EXTENSIONS,
  getExternalSubtitleContentType,
  resolveExternalSubtitlePath,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/externalSubtitles';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import { findThemeMedia } from '@/api/v1/shared/infrastructure/services/artwork/themeMedia';
import {
  findExtrasOf,
  findMusicVideoGainDb,
} from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import {
  getSystemAllowedPaths,
  sanitizeFilePathWithExtension,
} from '@/api/v1/shared/infrastructure/services/SanitizationService';
import {
  deleteSrtFile,
  listSrtFiles,
  readSrtFile,
  writeSrtFile,
} from '@/api/v1/shared/infrastructure/services/subtitleFiles';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { serveFileWithRanges } from '@/api/v1/shared/infrastructure/web/http/RangeFileResponder';
import { messages } from '@/config/messages';
import { verifyVideoStreamToken } from '@/middleware/video.middleware';
import { getJwtSecret } from '@/utils/jwt-secret';
import { isLocalNetworkAddress } from '@/utils/remoteAccess';
import type {
  PlaybackSessionDTO,
  PlaybackSessionResponseDTO,
  SaveSubtitleFileDTO,
  SessionQualityDTO,
  SessionSubtitleResponseDTO,
  SubtitleUrlDTO,
  VideoUrlDTO,
  VideoVolumeGainDTO,
} from '../../../application/dtos/VideoStreamingDTOs';
import { prepareBackgroundVideo } from '../../services/backgroundVideo';

type AuthenticatedRequest = ExpressRequest & { user?: { id?: string } };

/** Mbps set by the administrator for the user, only outside the local network. */
function userBitrateLimit(req: ExpressRequest): number | undefined {
  const limit = Number((req.user as { internetBitrateLimit?: number })?.internetBitrateLimit);
  const ip = req.ip || req.socket?.remoteAddress || '';
  return limit > 0 && !isLocalNetworkAddress(ip) ? limit * 1000 : undefined;
}

const SPEED_TEST_CHUNK = randomBytes(256 * 1024);
/** Enough for three seconds at 500 Mbps */
const SPEED_TEST_CHUNKS = 768;

/** Random bytes, so nothing on the way can compress them. */
function sendSpeedTest(res: ExpressResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', SPEED_TEST_CHUNK.length * SPEED_TEST_CHUNKS);
  res.setHeader('Cache-Control', 'no-store, no-transform');

  let sent = 0;
  const data = new Readable({
    read() {
      this.push(sent++ < SPEED_TEST_CHUNKS ? SPEED_TEST_CHUNK : null);
    },
  });

  return new Promise((resolve) => {
    // Also when the client hangs up
    pipeline(data, res, () => resolve());
  });
}

function sessionFileUrl(sessionId: string, file: string): string {
  return `/video-streaming/hls/${sessionId}/${file}`;
}

const hasOwner = ({ collectionId, albumId, playlistId }: ExtrasOwner) =>
  !!(collectionId || albumId || playlistId);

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

  private async findExtraPath(
    filePath: string,
    owner: ExtrasOwner,
    req: ExpressRequest,
  ): Promise<string | null> {
    if (!req.user) return null;
    const { collectionId, albumId, playlistId } = owner;
    if (collectionId) await AccessControlService.assertAccess(req.user, 'collection', collectionId);
    else if (albumId) await AccessControlService.assertAccess(req.user, 'album', albumId);
    else if (playlistId) await AccessControlService.assertAccess(req.user, 'playlist', playlistId);

    const normalize = (value: string) => path.resolve(value).toLowerCase();
    const wanted = normalize(filePath);
    const extras = await findExtrasOf(owner);
    return extras.find((extra) => normalize(extra.src) === wanted)?.src ?? null;
  }

  /** The video of an extra or of the library whose subtitle files are being edited. */
  private async resolveSubtitleVideo(
    target: ExtrasOwner & { videoId?: string; filePath?: string },
    req: ExpressRequest,
  ): Promise<string> {
    let videoSrc: string | null | undefined;
    if (hasOwner(target) && target.filePath) {
      videoSrc = await this.findExtraPath(target.filePath, target, req);
    } else if (target.videoId) {
      await AccessControlService.assertAccess(
        AccessControlService.requireUser(req),
        'video',
        target.videoId,
      );
      videoSrc = (await useCases.getVideoById().execute(target.videoId))?.fileSrc;
    }
    if (!videoSrc) throw new NotFoundException(messages.errors.notFound.file);
    return videoSrc;
  }

  private async resolveVideoPath(
    filePath: string,
    localId?: string,
    req?: ExpressRequest,
    owner: ExtrasOwner = {},
  ): Promise<string | null> {
    if (!localId) {
      const normalizedPath = (filePath || '').trim();
      if (!normalizedPath || normalizedPath === 'none') {
        return null;
      }

      // Extra videos are plain files, not library videos: accept the path only when it is one of
      // the extras of a collection, album or playlist the user can read.
      if (hasOwner(owner) && req?.user) {
        const extraPath = await this.findExtraPath(normalizedPath, owner, req);
        if (extraPath) return extraPath;
      }

      // Prefer known library media paths for any client.
      const getVideoByPathFactory = (
        useCases as {
          getVideoByPath?: () => {
            execute: (filePath: string) => Promise<{ id?: string; fileSrc?: string } | null>;
          };
        }
      ).getVideoByPath;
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
   * Decide how a video is delivered to this client (direct, remux with converted audio or full
   * transcode) and open the HLS session for the last two
   */
  @Post('sessions')
  @Security('cookieAuth')
  public async createPlaybackSession(
    @Body() body: PlaybackSessionDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<PlaybackSessionResponseDTO>> {
    const user = AccessControlService.requireUser(req);
    await AccessControlService.assertAccess(user, 'video', body.videoId);
    const video = await useCases.getVideoById().execute(body.videoId);
    if (!video?.fileSrc || !fileSystemService.existsSync(video.fileSrc)) {
      throw new NotFoundException(messages.errors.notFound.video);
    }

    const userId = (req as AuthenticatedRequest).user?.id as string;
    const limits = [body.maxBitrate, userBitrateLimit(req)].filter(
      (value): value is number => !!value && value > 0,
    );
    const { mode, sessionId, bitrate, sourceBitrate } = await videoTranscodingService.openSession({
      userId,
      filePath: video.fileSrc,
      audioTrack: body.audioTrack,
      replaces: body.replaces,
      allowTranscoding:
        (req.user as { allowVideoTranscoding?: boolean }).allowVideoTranscoding !== false,
      constraints: {
        videoCodecs: body.videoCodecs,
        audioCodecs: body.audioCodecs,
        excludedAudioCodecs: body.excludedAudioCodecs,
        hdr: body.hdr,
        maxHeight: body.maxHeight,
        maxBitrate: limits.length ? Math.min(...limits) : undefined,
        minimumMode: body.minimumMode,
      },
    });

    let url: string;
    if (sessionId) {
      url = sessionFileUrl(sessionId, 'index.m3u8');
    } else {
      const token = jwt.sign({ userId, path: video.fileSrc }, getJwtSecret(), { expiresIn: '2m' });
      url = `/video-streaming/passthrough?${new URLSearchParams({ token }).toString()}`;
    }

    return ApiResponse.success(
      { mode, url, bitrate, sourceBitrate, sessionId: sessionId ?? null },
      messages.success.fetch,
    );
  }

  /**
   * Data for the client to measure its connection: it reads for a few seconds and hangs up
   */
  @Get('speed-test')
  @Security('cookieAuth')
  public async speedTest(@Request() req: ExpressRequest): Promise<void> {
    await sendSpeedTest(this.getStreamingResponse(req));
  }

  /**
   * Raise or lower the quality of a transcoding session without reloading the player. Returns the
   * kbps being sent.
   */
  @Post('sessions/{sessionId}/quality')
  @Security('cookieAuth')
  public async changeSessionQuality(
    @Path() sessionId: string,
    @Body() body: SessionQualityDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<number>> {
    const bitrate = videoTranscodingService.changeQuality(
      sessionId,
      (req as AuthenticatedRequest).user?.id as string,
      Math.min(body.maxBitrate, userBitrateLimit(req) ?? body.maxBitrate),
    );
    return ApiResponse.success(bitrate, messages.success.fetch);
  }

  /**
   * Stop the processing of a playback session and delete its files
   */
  @Delete('sessions/{sessionId}')
  @Security('cookieAuth')
  public async closePlaybackSession(
    @Path() sessionId: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<boolean>> {
    videoTranscodingService.closeSession(
      sessionId,
      (req as AuthenticatedRequest).user?.id as string,
    );
    return ApiResponse.success(true, messages.success.fetch);
  }

  /**
   * Extract a subtitle track of the file of a session (HLS carries none). Ask again until `ready`.
   */
  @Post('sessions/{sessionId}/subtitles/{streamIndex}')
  @Security('cookieAuth')
  public async prepareSessionSubtitle(
    @Path() sessionId: string,
    @Path() streamIndex: number,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<SessionSubtitleResponseDTO>> {
    const { ready, file } = await videoTranscodingService.prepareSubtitle(
      sessionId,
      (req as AuthenticatedRequest).user?.id as string,
      streamIndex,
    );
    return ApiResponse.success(
      { ready, url: file ? sessionFileUrl(sessionId, file) : null },
      messages.success.fetch,
    );
  }

  /**
   * Playlist, segments and subtitles of a playback session. The unguessable session id is what
   * grants access, so the players need no token on every request.
   */
  @Get('hls/{sessionId}/{file}')
  public async streamSessionFile(
    @Path() sessionId: string,
    @Path() file: string,
    @Request() req: ExpressRequest,
  ): Promise<void> {
    const res = this.getStreamingResponse(req);

    if (file === 'index.m3u8') {
      const playlist = videoTranscodingService.getPlaylist(sessionId);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-store');
      res.end(playlist);
      return;
    }

    const segment = /^(\d{1,6})\.ts$/.exec(file);
    const filePath = segment
      ? await videoTranscodingService.getSegment(sessionId, Number(segment[1]))
      : videoTranscodingService.getSubtitlePath(sessionId, file);
    const stat = fileSystemService.getFileStatsSync(filePath);
    if (!stat) {
      throw new NotFoundException(messages.errors.notFound.file);
    }

    serveFileWithRanges({
      req,
      res,
      size: stat.size,
      contentType: segment ? 'video/mp2t' : 'application/octet-stream',
      headers: { 'Cache-Control': 'no-store' },
      open: (range) => fileSystemService.createReadStream(filePath, range) as Readable,
    });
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
    const { filePath, localId, collectionId, albumId, playlistId, expiresIn } = body;

    let path = await this.resolveVideoPath(filePath, localId, req, {
      collectionId,
      albumId,
      playlistId,
    });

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
    // What evens out its loudness, for the player to apply it
    if (background?.gainDb !== undefined) params.set('gain', background.gainDb.toFixed(1));
    const url = `/video-streaming/passthrough?${params.toString()}`;

    return ApiResponse.success(url, messages.success.fetch);
  }

  /**
   * List the SRT files next to a video (`<video>.srt`, `<video>.es.srt`...)
   */
  @Get('subtitle-files')
  @Security('adminAuth')
  public async getSubtitleFiles(
    @Request() req: ExpressRequest,
    @Query() videoId?: string,
    @Query() filePath?: string,
    @Query() collectionId?: string,
    @Query() albumId?: string,
    @Query() playlistId?: string,
  ): Promise<ApiResponse<SubtitleFile[]>> {
    const video = await this.resolveSubtitleVideo(
      { videoId, filePath, collectionId, albumId, playlistId },
      req,
    );
    return ApiResponse.success(await listSrtFiles(video), messages.success.fetch);
  }

  /**
   * Read the text of an SRT next to a video
   */
  @Get('subtitle-files/content')
  @Security('adminAuth')
  public async getSubtitleFileContent(
    @Request() req: ExpressRequest,
    @Query() suffix: string,
    @Query() videoId?: string,
    @Query() filePath?: string,
    @Query() collectionId?: string,
    @Query() albumId?: string,
    @Query() playlistId?: string,
  ): Promise<ApiResponse<string>> {
    const video = await this.resolveSubtitleVideo(
      { videoId, filePath, collectionId, albumId, playlistId },
      req,
    );
    return ApiResponse.success(await readSrtFile(video, suffix), messages.success.fetch);
  }

  /**
   * Create or replace an SRT next to a video (the previous one is kept as `.bak`)
   */
  @Put('subtitle-files')
  @Security('adminAuth')
  public async saveSubtitleFile(
    @Body() body: SaveSubtitleFileDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<SubtitleFile>> {
    const video = await this.resolveSubtitleVideo(body, req);
    return ApiResponse.success(
      await writeSrtFile(video, body.suffix, body.content),
      messages.success.update,
    );
  }

  /**
   * Delete an SRT next to a video (a copy is kept as `.bak`)
   */
  @Delete('subtitle-files')
  @Security('adminAuth')
  public async deleteSubtitleFile(
    @Request() req: ExpressRequest,
    @Query() suffix: string,
    @Query() videoId?: string,
    @Query() filePath?: string,
    @Query() collectionId?: string,
    @Query() albumId?: string,
    @Query() playlistId?: string,
  ): Promise<ApiResponse<null>> {
    const video = await this.resolveSubtitleVideo(
      { videoId, filePath, collectionId, albumId, playlistId },
      req,
    );
    await deleteSrtFile(video, suffix);
    return ApiResponse.success(null, messages.success.delete);
  }

  /**
   * Gain (dB, never positive) a music or lyrics video plays with: the one of its song. null when
   * it has no song, and plays as it is.
   */
  @Post('volume-gain')
  @Security('cookieAuth')
  public async getVolumeGain(
    @Body() body: VideoVolumeGainDTO,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<number | null>> {
    const { filePath, collectionId, albumId, playlistId } = body;
    const owner = { collectionId, albumId, playlistId };

    const extraPath = hasOwner(owner) ? await this.findExtraPath(filePath, owner, req) : null;
    if (!extraPath) throw new NotFoundException(messages.errors.notFound.file);

    const gainDb = await findMusicVideoGainDb(owner, extraPath);
    return ApiResponse.success(gainDb, messages.success.fetch);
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
    const { videoId, filePath, file, expiresIn } = body;
    const { collectionId, albumId, playlistId } = body;
    const owner = { collectionId, albumId, playlistId };

    let videoSrc: string | null | undefined;
    if (hasOwner(owner) && filePath) {
      // An extra video the user can read: a plain file, not a library video
      videoSrc = await this.findExtraPath(filePath, owner, req);
    } else if (videoId) {
      await AccessControlService.assertAccess(
        AccessControlService.requireUser(req),
        'video',
        videoId,
      );
      videoSrc = (await useCases.getVideoById().execute(videoId))?.fileSrc;
    }
    // Only the subtitle files found next to the video: never any other file of the folder
    const subtitlePath = videoSrc && file ? await resolveExternalSubtitlePath(videoSrc, file) : null;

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
