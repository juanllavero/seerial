import type {
  CatalogAlbumDetail,
  CatalogArtistDetail,
  CatalogHome,
  CatalogSearchResult,
  CatalogTrack,
  LyricsLine,
  MusicStreamDescriptor,
  MusicStreamRequest,
} from '@seerial/domain';
import type { Request as ExpressRequest } from 'express';
import {
  Body,
  Controller,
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
import { signStreamDescriptor } from '@/api/v1/music/infrastructure/web/streamDescriptor';
import {
  catalogBrowser,
  catalogStreamService,
  externalAudioService,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import {
  BadRequestException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { messages } from '@/config/messages';

interface SourceCandidateDTO {
  videoId: string;
  title: string;
  channel: string;
  duration: number;
  score: number;
  isCurrent: boolean;
}

const allowedLibraries = (req: ExpressRequest) =>
  AccessControlService.getAllowedLibraryIds(AccessControlService.requireUser(req));

/**
 * Public music catalog (Deezer) for the mobile client. Results say whether each item is already
 * in the user library. Catalog tracks are streamed from the library when the user has them, and
 * from YouTube (downloaded by the server with yt-dlp) otherwise.
 */
@Route('catalog')
@Tags('Catalog')
export class CatalogController extends Controller {
  /**
   * Search tracks, albums and artists
   */
  @Get('search')
  @Security('cookieAuth')
  public async search(
    @Query() q: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<CatalogSearchResult>> {
    const result = await catalogBrowser.search(q ?? '', await allowedLibraries(req));
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Home page rows: recommendations based on the history and the library, new releases, charts
   */
  @Get('home')
  @Security('cookieAuth')
  public async home(
    @Request() req: ExpressRequest,
    @Query() refresh?: boolean,
  ): Promise<ApiResponse<CatalogHome>> {
    const user = AccessControlService.requireUser(req);
    const result = await catalogBrowser.getHome(user.id, await allowedLibraries(req), !!refresh);
    return ApiResponse.success(result, messages.success.fetch);
  }

  @Get('tracks/{id}')
  @Security('cookieAuth')
  public async getTrack(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<CatalogTrack>> {
    const result = await catalogBrowser.getTrack(id, await allowedLibraries(req));
    if (!result) throw new NotFoundException();
    return ApiResponse.success(result, messages.success.fetch);
  }

  @Get('albums/{id}')
  @Security('cookieAuth')
  public async getAlbum(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<CatalogAlbumDetail>> {
    const result = await catalogBrowser.getAlbum(id, await allowedLibraries(req));
    if (!result) throw new NotFoundException(messages.errors.notFound.album);
    return ApiResponse.success(result, messages.success.fetch);
  }

  @Get('artists/{id}')
  @Security('cookieAuth')
  public async getArtist(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<CatalogArtistDetail>> {
    const result = await catalogBrowser.getArtist(id, await allowedLibraries(req));
    if (!result) throw new NotFoundException(messages.errors.notFound.artist);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Songs similar to an artist, to keep playing when the queue ends (autoplay)
   */
  @Get('radio')
  @Security('cookieAuth')
  public async radio(
    @Request() req: ExpressRequest,
    @Query() artistName?: string,
    @Query() artistId?: string,
  ): Promise<ApiResponse<CatalogTrack[]>> {
    const result = await catalogBrowser.getRadio(
      { artistName, catalogArtistId: artistId },
      await allowedLibraries(req),
    );
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Lyrics of a catalog track: the library ones if the user has the song, LRCLIB otherwise
   */
  @Get('tracks/{id}/lyrics')
  @Security('cookieAuth')
  public async getLyrics(@Path() id: string): Promise<ApiResponse<LyricsLine[]>> {
    const result = await catalogBrowser.getLyrics(id);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Signed stream of a catalog track (12 hours). The first time, the server downloads the audio
   * (a few seconds); the next times it comes from the cache.
   */
  @Post('tracks/{id}/stream')
  @Security('cookieAuth')
  public async getStream(
    @Path() id: string,
    @Body() body: MusicStreamRequest,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicStreamDescriptor>> {
    const user = AccessControlService.requireUser(req);
    const prepared = await catalogStreamService.prepare(
      id,
      body ?? {},
      await allowedLibraries(req),
    );
    return ApiResponse.success(signStreamDescriptor(user.id, prepared), messages.success.fetch);
  }

  /**
   * Gets the next catalog tracks of the queue ready in the background
   */
  @Post('prefetch')
  @Security('cookieAuth')
  public async prefetch(@Body() body: { trackIds: string[] }): Promise<ApiResponse<null>> {
    catalogStreamService.prefetch(Array.isArray(body?.trackIds) ? body.trackIds : []);
    return ApiResponse.success(null, messages.success.fetch);
  }

  /**
   * Possible YouTube sources of a track ("wrong source"), best first
   */
  @Get('tracks/{id}/sources')
  @Security('adminAuth')
  public async getSources(@Path() id: string): Promise<ApiResponse<SourceCandidateDTO[]>> {
    const track = await catalogBrowser.getTrack(id, null);
    if (!track) throw new NotFoundException();
    const [current, candidates] = await Promise.all([
      externalAudioService.resolveSource(track, 0),
      externalAudioService.listCandidates(track),
    ]);
    return ApiResponse.success(
      candidates.slice(0, 10).map(({ candidate, score }) => ({
        videoId: candidate.videoId,
        title: candidate.title,
        channel: candidate.channel,
        duration: candidate.duration,
        score: Math.round(score),
        isCurrent: candidate.videoId === current?.videoId,
      })),
      messages.success.fetch,
    );
  }

  /**
   * Uses another YouTube video as the audio of a track, for every user
   */
  @Put('tracks/{id}/source')
  @Security('adminAuth')
  public async setSource(
    @Path() id: string,
    @Body() body: { videoId: string },
  ): Promise<ApiResponse<null>> {
    const track = await catalogBrowser.getTrack(id, null);
    if (!track) throw new NotFoundException();
    const candidates = await externalAudioService.listCandidates(track);
    const chosen = candidates.find(({ candidate }) => candidate.videoId === body?.videoId);
    if (!chosen) throw new BadRequestException(messages.errors.validation.invalidData);
    await externalAudioService.setSource(track, chosen.candidate);
    return ApiResponse.success(null, messages.success.update);
  }
}
