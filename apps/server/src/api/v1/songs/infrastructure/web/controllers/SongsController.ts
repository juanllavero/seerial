import type { LyricFile, LyricFileFormat, LyricFileRole, LyricsLine } from '@seerial/domain';
import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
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
  songsRepo,
  useCases,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import { findThemeMedia } from '@/api/v1/shared/infrastructure/services/artwork/themeMedia';
import { mergeLiveVersionOrder } from '@/api/v1/shared/infrastructure/services/liveVersionOrder';
import {
  deleteLyricFile,
  listLyricFiles,
  readLyricFile,
  writeLyricFile,
} from '@/api/v1/shared/infrastructure/services/lyricsFiles';
import { findLyricsForSong } from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { messages } from '@/config/messages';
import { verifyAudioStreamToken } from '@/middleware/audio.middleware';
import type {
  ReorderLiveVersionsDTO,
  SaveLyricFileBodyDTO,
  SongUrlDTO,
  UpdateSongDTO,
} from '../../../application/dtos/SongDTOs';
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
    return localId ? this.resolveThemePath(localId) : this.resolveFilePath(filePath, req);
  }

  private async assertSongAccess(songId?: string, req?: ExpressRequest): Promise<void> {
    if (songId && req?.user) await AccessControlService.assertAccess(req.user, 'song', songId);
  }

  /** A file asked by its path */
  private async resolveFilePath(filePath: string, req?: ExpressRequest): Promise<string | null> {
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
    // Compatibility fallback for test/mocked environments missing this use case.
    if (typeof getSongByPathFactory !== 'function') return normalizedPath;

    const knownSong = await getSongByPathFactory().execute(normalizedPath);
    if (knownSong?.fileSrc) {
      await this.assertSongAccess(knownSong.id, req);
      return knownSong.fileSrc;
    }

    if (await this.isCompanionFile(normalizedPath, req)) return normalizedPath;

    // Keep desktop local-file playback working when the request is local.
    return this.isLoopbackRequest(req) ? normalizedPath : null;
  }

  /** Dolby Atmos versions are not songs, but belong to one */
  private async isCompanionFile(filePath: string, req?: ExpressRequest): Promise<boolean> {
    const getSongByAnyFilePath = (
      useCases as {
        getSongByAnyFilePath?: () => {
          execute: (filePath: string) => Promise<{ id?: string } | null>;
        };
      }
    ).getSongByAnyFilePath;
    const owner =
      typeof getSongByAnyFilePath === 'function'
        ? await getSongByAnyFilePath().execute(filePath)
        : null;
    if (!owner) return false;
    await this.assertSongAccess(owner.id, req);
    return true;
  }

  /** The theme music of a movie, season or series */
  private async resolveThemePath(localId: string): Promise<string | null> {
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
   * Read the tags and the embedded picture of the file of the song again
   */
  @Post('{id}/metadata/refresh')
  @Security('adminAuth')
  public async refreshMetadata(@Path() id: string): Promise<ApiResponse<null>> {
    await useCases.refreshMusicMetadata().song(id);
    return ApiResponse.success(null, messages.success.update);
  }

  /**
   * Set the order in which the live versions of a song are listed
   */
  @Patch('{id}/live-versions/order')
  @Security('adminAuth')
  public async reorderLiveVersions(
    @Path() id: string,
    @Body() body: ReorderLiveVersionsDTO,
  ): Promise<ApiResponse<null>> {
    const saved = (await songsRepo.findLiveVersionOrders([id])).get(id) ?? [];
    await songsRepo.setLiveVersionOrder(id, mergeLiveVersionOrder(body.versions, saved));
    return ApiResponse.success(null, messages.success.update);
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
   * List the lyric files of a song (original, pronunciation and translations)
   */
  @Get('{id}/lyrics/files')
  @Security('adminAuth')
  public async getLyricFiles(@Path() id: string): Promise<ApiResponse<LyricFile[]>> {
    return ApiResponse.success(await listLyricFiles(id), messages.success.fetch);
  }

  /**
   * Read the text of a lyric file of a song
   */
  @Get('{id}/lyrics/files/content')
  @Security('adminAuth')
  public async getLyricFileContent(
    @Path() id: string,
    @Query() format: LyricFileFormat,
    @Query() role: LyricFileRole,
    @Query() language?: string,
  ): Promise<ApiResponse<string>> {
    const content = await readLyricFile(id, { format, role, language });
    return ApiResponse.success(content, messages.success.fetch);
  }

  /**
   * Create or replace a lyric file of a song (the previous one is kept as `.bak`)
   */
  @Put('{id}/lyrics/files')
  @Security('adminAuth')
  public async saveLyricFile(
    @Path() id: string,
    @Body() body: SaveLyricFileBodyDTO,
  ): Promise<ApiResponse<LyricFile>> {
    const { content, ...ref } = body;
    return ApiResponse.success(await writeLyricFile(id, ref, content), messages.success.update);
  }

  /**
   * Delete a lyric file of a song (a copy is kept as `.bak`)
   */
  @Delete('{id}/lyrics/files')
  @Security('adminAuth')
  public async deleteLyricFileOfSong(
    @Path() id: string,
    @Query() format: LyricFileFormat,
    @Query() role: LyricFileRole,
    @Query() language?: string,
  ): Promise<ApiResponse<null>> {
    await deleteLyricFile(id, { format, role, language });
    return ApiResponse.success(null, messages.success.delete);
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
      req.query?.transcode === 'true',
    );

    // Stream the file
    audioProcessingService.streamFile(streamablePath, req, res);
  }
}
