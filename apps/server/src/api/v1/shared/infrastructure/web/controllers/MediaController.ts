import type { Request as ExpressRequest } from 'express';
import { Get, Path, Query, Request, Route, Security, Tags } from '@tsoa/runtime';
import { messages } from '@/config/messages';
import { AccessControlService, type AccessKind } from '../../services/AccessControlService';
import { findMediaBackground, getDetails } from '../../services/MediaDetailsService';
import { BadRequestException } from '../exceptions/HTTPExceptions';
import { ApiResponse } from '../http/APIResponse';

// Maps `getDetails` types to the kind of resource whose library must be readable
const DETAILS_ACCESS_KIND: Record<string, AccessKind> = {
  collection: 'collection',
  series: 'series',
  season: 'season',
  seriesBySeasonId: 'season',
  episode: 'episode',
  'episode-video': 'episode',
  video: 'video',
  movie: 'movie',
  'movie-video': 'movie',
  album: 'album',
};

@Route('media')
@Tags('Media')
export class MediaController {
  /**
   * Get media details by type and ID
   */
  @Get('details/{type}')
  @Security('cookieAuth')
  public async getDetails(
    @Path() type: string,
    @Query() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<unknown>> {
    const kind = DETAILS_ACCESS_KIND[type];
    if (kind) await AccessControlService.assertAccess(AccessControlService.requireUser(req), kind, id);
    return ApiResponse.success(await getDetails(type, id), messages.success.fetch);
  }

  /**
   * Get media background by item type, media type and ID
   */
  @Get('{itemType}/{mediaType}')
  @Security('cookieAuth')
  public async getMediaBackground(
    @Path() itemType: string,
    @Path() mediaType: string,
    @Query() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<unknown>> {
    if (!['movie', 'series', 'season'].includes(itemType)) {
      throw new BadRequestException("Invalid itemType. Must be 'movie', 'series', or 'season'.");
    }

    if (!['video', 'music'].includes(mediaType)) {
      throw new BadRequestException("Invalid mediaType. Must be 'video' or 'music'.");
    }

    await AccessControlService.assertAccess(
      AccessControlService.requireUser(req),
      itemType as 'movie' | 'series' | 'season',
      id,
    );

    return ApiResponse.success(
      await findMediaBackground(
        mediaType as 'video' | 'music',
        itemType as 'movie' | 'series' | 'season',
        id,
      ),
      messages.success.fetch,
    );
  }
}
