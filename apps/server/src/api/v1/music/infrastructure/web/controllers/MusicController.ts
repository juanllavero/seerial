import type {
  CreatePlaylistRequest,
  MusicAlbumDetail,
  MusicAlbumSummary,
  MusicArtistDetail,
  MusicArtistSummary,
  MusicPage,
  MusicPlaylistDetail,
  MusicPlaylistSummary,
  MusicStreamDescriptor,
  MusicStreamRequest,
  MusicTrack,
  PlayEventInput,
  PlayList,
  RecentlyPlayedItem,
  UpdatePlaylistRequest,
} from '@seerial/domain';
import type { Request as ExpressRequest } from 'express';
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
  musicQueries,
  playHistory,
  useCases,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { ApiResponse } from '@/api/v1/shared/infrastructure/web/http/APIResponse';
import type { UserDTO } from '@/api/v1/users/application/dtos/UserDTOs';
import { messages } from '@/config/messages';
import { signStreamDescriptor } from '../streamDescriptor';

const MAX_PLAYLIST_SONGS_PER_REQUEST = 500;

function toPlaylistSummary(playList: PlayList, user: UserDTO): MusicPlaylistSummary {
  const isFolder = !!playList.folder || !!playList.libraryId;
  return {
    id: playList.id,
    title: playList.title,
    description: playList.description ?? '',
    coverSrc: playList.coverSrc || null,
    images: playList.images ?? [],
    songCount: playList.songs?.length ?? 0,
    isFolderPlaylist: !!playList.folder,
    canEdit:
      AccessControlService.isAdmin(user) ||
      (!isFolder && !!playList.userId && playList.userId === user.id),
  };
}

/**
 * Music-only endpoints for the mobile client: a flat view of every music library the user can
 * read, mobile-aware streaming, play history and the user's own playlists. The web and desktop
 * endpoints are not affected.
 */
@Route('music')
@Tags('Music')
export class MusicController extends Controller {
  private async assertCanEditPlaylist(user: UserDTO, id: string): Promise<void> {
    const playList = await useCases.getPlayListById().execute(id);
    if (!playList) throw new NotFoundException(messages.errors.notFound.playlist);
    if (!(await AccessControlService.canEditPlayList(user, id))) {
      throw new ForbiddenException(messages.errors.token.noAccess);
    }
  }

  /**
   * Albums of every music library the user can read, sorted by title
   */
  @Get('albums')
  @Security('cookieAuth')
  public async getAlbums(
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicAlbumSummary[]>> {
    const allowed = await AccessControlService.getAllowedLibraryIds(
      AccessControlService.requireUser(req),
    );
    const result = await useCases.getMusicAlbums().execute(allowed);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Albums whose files were added or changed most recently
   */
  @Get('recently-added')
  @Security('cookieAuth')
  public async getRecentlyAdded(
    @Request() req: ExpressRequest,
    @Query() limit?: number,
  ): Promise<ApiResponse<MusicAlbumSummary[]>> {
    const allowed = await AccessControlService.getAllowedLibraryIds(
      AccessControlService.requireUser(req),
    );
    const result = await musicQueries.getRecentlyAdded(
      allowed,
      Math.min(Math.max(limit ?? 20, 1), 60),
    );
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Album with its tracks sorted by disc and track number
   */
  @Get('albums/{id}')
  @Security('cookieAuth')
  public async getAlbum(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicAlbumDetail>> {
    await AccessControlService.assertAccess(AccessControlService.requireUser(req), 'album', id);
    const result = await useCases.getMusicAlbum().execute(id);
    if (!result) throw new NotFoundException(messages.errors.notFound.album);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Artists with at least one album in a music library the user can read
   */
  @Get('artists')
  @Security('cookieAuth')
  public async getArtists(
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicArtistSummary[]>> {
    const allowed = await AccessControlService.getAllowedLibraryIds(
      AccessControlService.requireUser(req),
    );
    const result = await useCases.getMusicArtists().execute(allowed);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Artist with its albums (newest first) and tracks
   */
  @Get('artists/{id}')
  @Security('cookieAuth')
  public async getArtist(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicArtistDetail>> {
    const allowed = await AccessControlService.getAllowedLibraryIds(
      AccessControlService.requireUser(req),
    );
    const result = await useCases.getMusicArtist().execute(id, allowed);
    if (!result) throw new NotFoundException(messages.errors.notFound.artist);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Songs of every music library the user can read, sorted by title (paginated).
   * `q` keeps the songs whose title or artists contain it.
   */
  @Get('songs')
  @Security('cookieAuth')
  public async getSongs(
    @Request() req: ExpressRequest,
    @Query() offset?: number,
    @Query() limit?: number,
    @Query() q?: string,
  ): Promise<ApiResponse<MusicPage<MusicTrack>>> {
    const allowed = await AccessControlService.getAllowedLibraryIds(
      AccessControlService.requireUser(req),
    );
    const result = await useCases.getMusicSongs().execute(allowed, offset, limit, q);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Playlists the user can read (same rules as `GET /playlists`, plus the user's own ones)
   */
  @Get('playlists')
  @Security('cookieAuth')
  public async getPlaylists(
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicPlaylistSummary[]>> {
    const user = AccessControlService.requireUser(req);
    const all = await useCases.getPlayLists().execute();
    const visible = await AccessControlService.filterReadablePlayLists(user, all);
    const result = visible
      .map((playList) => toPlaylistSummary(playList, user))
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Playlist with its tracks, in playlist order
   */
  @Get('playlists/{id}')
  @Security('cookieAuth')
  public async getPlaylist(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicPlaylistDetail>> {
    const user = AccessControlService.requireUser(req);
    await AccessControlService.assertAccess(user, 'playlist', id);
    const playList = await useCases.getPlayListById().execute(id);
    if (!playList) throw new NotFoundException(messages.errors.notFound.playlist);

    const tracks = await musicQueries.toTracks(playList.songs ?? []);
    return ApiResponse.success(
      { ...toPlaylistSummary(playList, user), tracks },
      messages.success.fetch,
    );
  }

  /**
   * Creates a playlist owned by the user (any user, not only admins)
   */
  @Post('playlists')
  @Security('cookieAuth')
  public async createPlaylist(
    @Body() body: CreatePlaylistRequest,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicPlaylistSummary>> {
    const user = AccessControlService.requireUser(req);
    const title = body.title?.trim();
    if (!title) throw new BadRequestException(messages.errors.validation.invalidData);

    const playList = await useCases
      .createPlayList()
      .execute(
        { title: title.slice(0, 200), description: body.description?.slice(0, 2000) },
        user.id,
      );

    for (const songId of (body.songIds ?? []).slice(0, MAX_PLAYLIST_SONGS_PER_REQUEST)) {
      if (await AccessControlService.canAccess(user, 'song', songId)) {
        await useCases.addSongToPlayList().execute(playList.id, songId);
      }
    }

    const created = (await useCases.getPlayListById().execute(playList.id)) ?? playList;
    return ApiResponse.success(toPlaylistSummary(created, user), messages.success.create);
  }

  /**
   * Renames a playlist or changes its description (owner or admin)
   */
  @Patch('playlists/{id}')
  @Security('cookieAuth')
  public async updatePlaylist(
    @Path() id: string,
    @Body() body: UpdatePlaylistRequest,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<null>> {
    await this.assertCanEditPlaylist(AccessControlService.requireUser(req), id);
    await useCases.updatePlayList().execute(id, {
      ...(body.title?.trim() ? { title: body.title.trim().slice(0, 200) } : {}),
      ...(body.description !== undefined ? { description: body.description.slice(0, 2000) } : {}),
    });
    return ApiResponse.success(null, messages.success.update);
  }

  /**
   * Deletes a playlist (owner or admin). Its songs stay in the library.
   */
  @Delete('playlists/{id}')
  @Security('cookieAuth')
  public async deletePlaylist(
    @Path() id: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<null>> {
    await this.assertCanEditPlaylist(AccessControlService.requireUser(req), id);
    await useCases.deletePlayList().execute(id);
    return ApiResponse.success(null, messages.success.delete);
  }

  /**
   * Adds library songs to a playlist (owner or admin)
   */
  @Post('playlists/{id}/songs')
  @Security('cookieAuth')
  public async addPlaylistSongs(
    @Path() id: string,
    @Body() body: { songIds: string[] },
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<null>> {
    const user = AccessControlService.requireUser(req);
    await this.assertCanEditPlaylist(user, id);
    for (const songId of (body.songIds ?? []).slice(0, MAX_PLAYLIST_SONGS_PER_REQUEST)) {
      if (await AccessControlService.canAccess(user, 'song', songId)) {
        await useCases.addSongToPlayList().execute(id, songId);
      }
    }
    return ApiResponse.success(null, messages.success.create);
  }

  /**
   * Removes a song from a playlist (owner or admin)
   */
  @Delete('playlists/{id}/songs/{songId}')
  @Security('cookieAuth')
  public async removePlaylistSong(
    @Path() id: string,
    @Path() songId: string,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<null>> {
    await this.assertCanEditPlaylist(AccessControlService.requireUser(req), id);
    await useCases.removeSongFromPlayList().execute(id, songId);
    return ApiResponse.success(null, messages.success.delete);
  }

  /**
   * Reorders the songs of a playlist (owner or admin)
   */
  @Patch('playlists/{id}/order')
  @Security('cookieAuth')
  public async reorderPlaylist(
    @Path() id: string,
    @Body() body: { orderedSongIds: string[] },
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<boolean>> {
    await this.assertCanEditPlaylist(AccessControlService.requireUser(req), id);
    const result = await useCases.reorderPlayListSongs().execute(id, body.orderedSongIds ?? []);
    return ApiResponse.success(result, messages.success.order);
  }

  /**
   * Stores plays sent by the client (batched; also the ones queued while offline)
   */
  @Post('plays')
  @Security('cookieAuth')
  public async recordPlays(
    @Body() body: { events: PlayEventInput[] },
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<number>> {
    const user = AccessControlService.requireUser(req);
    const stored = await useCases.recordPlays().execute(user.id, body.events ?? []);
    return ApiResponse.success(stored, messages.success.create);
  }

  /**
   * Albums, playlists and artists the user played from, newest first
   */
  @Get('recently-played')
  @Security('cookieAuth')
  public async getRecentlyPlayed(
    @Request() req: ExpressRequest,
    @Query() limit?: number,
  ): Promise<ApiResponse<RecentlyPlayedItem[]>> {
    const user = AccessControlService.requireUser(req);
    const result = await useCases.getRecentlyPlayed().execute(user.id, limit);
    return ApiResponse.success(result, messages.success.fetch);
  }

  /**
   * Deletes the play history of the user
   */
  @Delete('plays')
  @Security('cookieAuth')
  public async clearHistory(@Request() req: ExpressRequest): Promise<ApiResponse<null>> {
    await playHistory.clear(AccessControlService.requireUser(req).id);
    return ApiResponse.success(null, messages.success.delete);
  }

  /**
   * Signed stream URL of a song for a mobile client.
   *
   * The audio is sent untouched when the device can decode it (Dolby Atmos E-AC-3 in M4A/MP4 is
   * always sent untouched, so iOS can play it with spatial audio and head tracking). Otherwise it
   * is remuxed or transcoded once and cached. The URL lasts 12 hours.
   */
  @Post('songs/{id}/stream')
  @Security('cookieAuth')
  public async getSongStream(
    @Path() id: string,
    @Body() body: MusicStreamRequest,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicStreamDescriptor>> {
    const user = AccessControlService.requireUser(req);
    await AccessControlService.assertAccess(user, 'song', id);

    const prepared = await useCases.prepareMobileStream().execute(id, body ?? {});
    if (!prepared) throw new NotFoundException(messages.errors.notFound.song);
    return ApiResponse.success(signStreamDescriptor(user.id, prepared), messages.success.fetch);
  }

  /**
   * Same as the stream URL, for saving the song on the device (offline). Requires the
   * "allow downloads" permission of the user.
   */
  @Post('songs/{id}/download')
  @Security('cookieAuth')
  public async getSongDownload(
    @Path() id: string,
    @Body() body: MusicStreamRequest,
    @Request() req: ExpressRequest,
  ): Promise<ApiResponse<MusicStreamDescriptor>> {
    const user = AccessControlService.requireUser(req);
    if (!AccessControlService.isAdmin(user) && !user.allowDownloads) {
      throw new ForbiddenException('Downloads are not allowed for this user');
    }
    await AccessControlService.assertAccess(user, 'song', id);

    const prepared = await useCases.prepareMobileStream().execute(id, body ?? {});
    if (!prepared) throw new NotFoundException(messages.errors.notFound.song);
    return ApiResponse.success(signStreamDescriptor(user.id, prepared), messages.success.fetch);
  }
}
