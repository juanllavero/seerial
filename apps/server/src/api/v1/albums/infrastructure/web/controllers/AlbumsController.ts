import { applyUserImages } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import type { Request as ExpressRequest } from 'express';
import { Body, Controller, Delete, Get, Patch, Path, Post, Query, Request, Route, Security, Tags } from '@tsoa/runtime';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import { useCases } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { messages } from '@/config/messages';
import type {
  LiveVersion,
  MusicVideo,
  PlayBackInfo,
  SongLyricsTiming,
  UpdateAlbumDTO,
} from '@seerial/domain';
import {
  findAlbumLiveVersions,
  findAlbumMusicVideos,
} from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import { findAlbumLyricsTimings } from '@/api/v1/shared/infrastructure/services/lyricsTimings';
import type { Album } from '../../../domain/Album';

@Route('albums')
@Tags('Albums')
export class AlbumsController extends Controller {
  /**
   * Get album by ID
   */
  @Get('{id}')
  @Security('cookieAuth')
  public async get(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<Album | null>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'album', id);
    const result = await useCases.getAlbumById().execute(id);

    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Songs of the album that have a music video among the extras
   */
  @Get('{id}/music-videos')
  @Security('cookieAuth')
  public async getMusicVideos(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicVideo[]>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'album', id);

    return ApiResponse.success(await findAlbumMusicVideos(id), messages.success.fetch);
  }

  /**
   * How the lyrics of the songs of the album are synced (songs without lyrics are left out)
   */
  @Get('{id}/lyrics-timings')
  @Security('cookieAuth')
  public async getLyricsTimings(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<SongLyricsTiming[]>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'album', id);

    return ApiResponse.success(await findAlbumLyricsTimings(id), messages.success.fetch);
  }

  /**
   * Live performances of the songs of the album: extras and chapters of the movies of its collection
   */
  @Get('{id}/live-versions')
  @Security('cookieAuth')
  public async getLiveVersions(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<LiveVersion[]>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'album', id);

    return ApiResponse.success(await findAlbumLiveVersions(id), messages.success.fetch);
  }

  /**
   * Tracks and playback preferences of one of the music videos of an album
   */
  @Get('{id}/music-extras/playback-info')
  @Security('cookieAuth')
  public async getMusicExtraPlaybackInfo(
    @Path() id: string,
    @Query() path: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<PlayBackInfo>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'album', id);
    const info = await useCases.getMusicExtraPlaybackInfo().execute({ albumId: id }, path);

    return ApiResponse.success(info, messages.success.fetch);
  }

  /**
   * Complete the album with online information, the first time it is opened
   */
  @Post('{id}/metadata')
  @Security('cookieAuth')
  public async enrich(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<Album | null>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'album', id);
    const result = await useCases.enrichAlbum().execute(id);

    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Read the tags and the embedded pictures of the files of the album again
   */
  @Post('{id}/metadata/refresh')
  @Security('adminAuth')
  public async refreshMetadata(@Path() id: string): Promise<ApiResponse<null>> {
    await useCases.refreshMusicMetadata().album(id);

    return ApiResponse.success(null, messages.success.update);
  }

  /**
   * Update album details
   */
  @Patch('{id}')
  @Security('adminAuth')
  public async update(
    @Path() id: string,
    @Body() body: UpdateAlbumDTO,
  ): Promise<ApiResponse<Album>> {
    const data = await applyUserImages('album', id, body);
    const result = await useCases.updateAlbum().execute(id, data);

    return ApiResponse.success(result, messages.success.update);
  }

  /**
   * Delete an album
   */
  @Delete('{id}')
  @Security('adminAuth')
  public async delete(@Path() id: string): Promise<ApiResponse<null>> {
    await useCases.deleteAlbum().execute(id);

    return ApiResponse.success(null, messages.success.delete);
  }
}
