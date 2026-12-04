import type { MusicDownloadJob, MusicDownloadRequest } from '@seerial/domain';
import type { Request as ExpressRequest } from 'express';
import { Body, Controller, Delete, Get, Path, Post, Request, Route, Security, Tags } from '@tsoa/runtime';
import { libraryImportService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import { BadRequestException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import { messages } from '@/config/messages';

interface AddToLibraryBody extends MusicDownloadRequest {
  /** Playlist to add the songs to once they are in the library */
  addToPlaylistId?: string;
}

/**
 * "Add to library": catalog tracks downloaded by the server with yt-dlp, tagged and imported
 * into a music library. Only administrators can add content to the server.
 */
@Route('music/downloads')
@Tags('Music')
export class MusicDownloadsController extends Controller {
  /**
   * Jobs of the user (active ones and the last two weeks)
   */
  @Get()
  @Security('cookieAuth')
  public async list(@Request() req: ExpressRequest): Promise<ApiResponse<MusicDownloadJob[]>> {
    const user = AccessControlService.requireUser(req);
    const result = await libraryImportService.list(user.id);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Adds a catalog track or a whole album to a music library
   */
  @Post()
  @Security('adminAuth')
  public async add(
    @Body() body: AddToLibraryBody,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicDownloadJob[]>> {
    const user = AccessControlService.requireUser(req);
    if (!body?.catalogId || (body.type !== 'track' && body.type !== 'album')) {
      throw new BadRequestException(messages.errors.validation.invalidData);
    }
    const result = await libraryImportService.enqueue(
      user.id,
      { type: body.type, catalogId: String(body.catalogId), libraryId: body.libraryId },
      body.addToPlaylistId,
    );
    return ApiResponse.success(result, messages.success.create);
  }

  /**
   * Removes a job that has not started, has failed or has finished
   */
  @Delete('{id}')
  @Security('cookieAuth')
  public async cancel(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<null>> {
    const user = AccessControlService.requireUser(req);
    await libraryImportService.cancel(user.id, id, AccessControlService.isAdmin(user));
    return ApiResponse.success(null, messages.success.delete);
  }

  /**
   * Tries a failed job again
   */
  @Post('{id}/retry')
  @Security('cookieAuth')
  public async retry(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<null>> {
    const user = AccessControlService.requireUser(req);
    await libraryImportService.retry(user.id, id, AccessControlService.isAdmin(user));
    return ApiResponse.success(null, messages.success.update);
  }
}
