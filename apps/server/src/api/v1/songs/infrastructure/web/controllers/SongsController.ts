import path from 'node:path';
import type { LyricsLine } from '@seerial/domain';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import jwt from 'jsonwebtoken';
import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Path,
  Post,
  Query,
  Request,
  Route,
  Security,
  Tags,
} from '@tsoa/runtime';
import {
  serveGrowingFile,
  serveHlsPlaylist,
} from '@/api/v1/catalog/infrastructure/services/GrowingAudio';
import {
  audioProcessingService,
  externalAudioService,
  fileSystemService,
  moviesRepo,
  seasonsRepo,
  seriesRepo,
  useCases,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import { findThemeMedia } from '@/api/v1/shared/infrastructure/services/artwork/themeMedia';
import { findLyricsForSong } from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { messages } from '@/config/messages';
import { verifyAudioStreamToken } from '@/middleware/audio.middleware';
import type { SongUrlDTO, UpdateSongDTO } from '../../../application/dtos/SongDTOs';
import type { Song } from '../../../domain/Song';

type AuthenticatedRequest = ExpressRequest & { user?: { id?: string } };

@Route('songs')
@Tags('Songs')
export class SongsController extends Controller {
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

  private async resolveSongPath(
    filePath: string,
    localId?: string,
    req?: ExpressRequest,
  ): Promise<string | null> {
    if (!localId) {
      const normalizedPath = (filePath || '').trim();
      if (!normalizedPath || normalizedPath === 'none') {
        return null;
      }

      // Prefer known library media paths for any client.
      const getSongByPathFactory = (
        useCases as {
          getSongByPath?: () => {
            execute: (filePath: string) => Promise<{ id?: string; fileSrc?: string } | null>;
          };
        }
      ).getSongByPath;
      if (typeof getSongByPathFactory === 'function') {
        const knownSong = await getSongByPathFactory().execute(normalizedPath);
        if (knownSong?.fileSrc) {
          if (knownSong.id && req?.user) {
            await AccessControlService.assertAccess(req.user, 'song', knownSong.id);
          }
          return knownSong.fileSrc;
        }

        // Dolby Atmos versions and karaoke stems are not songs, but belong to one
        const getSongByAnyFilePath = (
          useCases as {
            getSongByAnyFilePath?: () => {
              execute: (filePath: string) => Promise<{ id?: string } | null>;
            };
          }
        ).getSongByAnyFilePath;
        const companionOwner =
          typeof getSongByAnyFilePath === 'function'
            ? await getSongByAnyFilePath().execute(normalizedPath)
            : null;
        if (companionOwner) {
          if (companionOwner.id && req?.user) {
            await AccessControlService.assertAccess(req.user, 'song', companionOwner.id);
          }
          return normalizedPath;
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
      const file = await findThemeMedia('movie', movie, 'theme');
      if (file) return file;
    }

    const season = seasonsRepo?.findById ? await seasonsRepo.findById(localId, 'few') : null;
    if (season) {
      const file = await findThemeMedia('season', season, 'theme');
      if (file) return file;
    }

    const series = seriesRepo?.findById ? await seriesRepo.findById(localId, 'few') : null;
    if (series) {
      const file = await findThemeMedia('series', series, 'theme');
      if (file) return file;
    }

    // Legacy fallback: resources/music/{localId}
    const localFolder = fileSystemService.getExternalPath(
      fileSystemService.join('resources', 'music', localId),
    );

    if (!(await fileSystemService.isFolder(localFolder))) {
      return null;
    }

    const [resolvedPath] = await fileSystemService.getValidMusicFiles(localFolder);

    return resolvedPath ?? null;
  }

  /**
   * Update song details
   */
  @Patch('{id}')
  @Security('adminAuth')
  public async update(@Path() id: string, @Body() body: UpdateSongDTO): Promise<ApiResponse<Song>> {
    const result = await useCases.updateSong().execute(id, body);
    return ApiResponse.success(result, messages.success.update);
  }

  /**
   * Delete a song
   */
  @Delete('{id}')
  @Security('adminAuth')
  public async delete(@Path() id: string): Promise<ApiResponse<null>> {
    await useCases.deleteSong().execute(id);
    return ApiResponse.success(null, messages.success.delete);
  }

  /**
   * Get song lyrics
   */
  @Get('{id}/lyrics')
  @Security('cookieAuth')
  public async getSongsLyrics(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<LyricsLine[]>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'song', id);
    const result = await findLyricsForSong(id);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Generate a JWT-signed URL for direct song streaming
   */
  @Post('stream-url')
  @Security('cookieAuth')
  public async getSongUrl(
    @Body() body: SongUrlDTO,
    @Query() isWeb?: string,
    @Query() isDesktop?: string,
    @Query() isMobile?: string,
    @Request() req?: ExpressRequest,
  ): Promise<ApiResponse<string | null>> {
    const userId = (req as AuthenticatedRequest | undefined)?.user?.id as string;
    const { filePath, localId, expiresIn } = body;

    const path = await this.resolveSongPath(filePath, localId, req);

    if (!path) {
      return ApiResponse.success(null, messages.success.fetch);
    }

    const token = jwt.sign(
      {
        userId,
        path,
      },
      process.env.JWT_SECRET || 'default-secret',
      { expiresIn: (expiresIn ?? '2m') as jwt.SignOptions['expiresIn'] },
    );

    const params = new URLSearchParams({ token });
    if (isWeb) {
      params.set('isWeb', isWeb);
    }
    if (isDesktop) {
      params.set('isDesktop', isDesktop);
    }
    if (isMobile) {
      params.set('isMobile', isMobile);
    }

    const url = `/songs/stream?${params.toString()}`;

    return ApiResponse.success(url, messages.success.fetch);
  }

  /**
   * Stream audio file
   */
  @Get('stream')
  public async streamAudio(@Request() req: ExpressRequest, @Query() isWeb?: string): Promise<void> {
    const res = req.res as ExpressResponse;

    await new Promise<void>((resolve, reject) => {
      verifyAudioStreamToken(req, res, (err?: unknown) => {
        if (err) reject(err);
        else resolve();
      });
    });

    const audioPath = req.audioParams?.path ?? '';
    const isWebBool = isWeb === 'true';

    // Catalog songs are played while the server is still downloading them
    if (req.query?.format === 'hls') {
      const token = new URLSearchParams({ token: String(req.query.token) });
      // The segments are byte ranges of this same route, relative to the playlist
      const served = await serveHlsPlaylist(decodeURIComponent(audioPath), `stream?${token}`, res);
      if (!served) throw new NotFoundException(messages.errors.notFound.file);
      return;
    }
    const growing = externalAudioService.getGrowingFile(decodeURIComponent(audioPath));
    if (growing) {
      await serveGrowingFile(growing, req, res);
      return;
    }

    // Get file path
    const streamablePath = await audioProcessingService.getStreamableAudioPath(
      decodeURIComponent(audioPath),
      isWebBool,
    );

    // Stream the file
    audioProcessingService.streamFile(streamablePath, req, res);
  }
}
