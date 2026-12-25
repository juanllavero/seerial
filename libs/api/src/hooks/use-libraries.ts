import type { ExtrasOwner, Collection, ContinueWatching, Library, PlayList } from '@seerial/domain'
import { API } from '../endpoints'
import { type ApiMutationResult, type ApiQueryResult, asBody, asVoid, type MutationHookOptions, type QueryHookOptions, useApiMutation, useApiQuery } from './common'

export interface GetLibraryContentParams {
    /** Only the server's `watched` filter exists; other query parameters are ignored. */
    watched?: boolean
    [key: string]: unknown
}

export type GetLibraryContentOptions<TResponse> = Omit<QueryHookOptions<TResponse>, 'params'> & {
    params?: GetLibraryContentParams
}

export const useGetLibraries = <TResponse = Library[]>(
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> => useApiQuery<TResponse>(['libraries', 'getAll'], API.libraries.getAll, options)

export const useGetLibrary = <TResponse = Library>(
    libraryId: string,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> => useApiQuery<TResponse>(['libraries', 'getById', libraryId], API.libraries.getById(libraryId), options)

export const useGetLibraryContent = <TResponse = unknown>(
    libraryId: string,
    options?: GetLibraryContentOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(['libraries', 'content', libraryId], API.libraries.content(libraryId), options)

export const useCreateLibrary = <TResponse = unknown, TBody = unknown>(
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['libraries', 'create'], API.libraries.create, 'POST', asBody, options)

export const useUpdateLibrary = <TResponse = unknown, TBody = unknown>(
    libraryId: string,
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['libraries', 'update', libraryId], API.libraries.update(libraryId), 'PATCH', asBody, options)

export const useDeleteLibrary = <TResponse = unknown>(
    libraryId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(['libraries', 'delete', libraryId], API.libraries.delete(libraryId), 'DELETE', asVoid, options)

export const useScanLibrary = <TResponse = unknown, TBody = unknown>(
    libraryId: string,
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['libraries', 'scan', libraryId], API.libraries.scan(libraryId), 'POST', asBody, options)

export const useReorderLibraries = <TResponse = unknown, TBody = unknown>(
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['libraries', 'reorder'], API.libraries.reorder, 'PATCH', asBody, options)

export const useReorderLibraryItems = <TResponse = unknown, TBody = unknown>(
    libraryId: string,
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(
        ['libraries', 'reorderItems', libraryId],
        API.libraries.reorderItems(libraryId),
        'PATCH',
        asBody,
        options,
    )

export const useGetPlaylists = <TResponse = PlayList[]>(
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> => useApiQuery<TResponse>(['playlists', 'getAll'], API.playlists.getAll, options)

export const useGetPlaylist = <TResponse = PlayList>(
    playlistId: string,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(['playlists', 'getById', playlistId], API.playlists.getById(playlistId), options)

export const useCreatePlaylist = <TResponse = unknown, TBody = unknown>(
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['playlists', 'create'], API.playlists.create, 'POST', asBody, options)

export const useUpdatePlaylist = <TResponse = unknown, TBody = unknown>(
    playlistId: string,
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['playlists', 'update', playlistId], API.playlists.update(playlistId), 'PATCH', asBody, options)

export const useReorderPlaylists = <TResponse = unknown, TBody = unknown>(
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['playlists', 'reorder'], API.playlists.reorder, 'PUT', asBody, options)

export const useDeletePlaylist = <TResponse = unknown>(
    playlistId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(['playlists', 'delete', playlistId], API.playlists.delete(playlistId), 'DELETE', asVoid, options)

export const useAddSongToPlaylist = <TResponse = unknown, TBody = unknown>(
    playlistId: string,
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(
        ['playlists', 'addSong', playlistId],
        API.playlists.addSong(playlistId),
        'POST',
        asBody,
        options,
    )

export const useRemoveSongFromPlaylist = <TResponse = unknown>(
    playlistId: string,
    songId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['playlists', 'removeSong', playlistId, songId],
        API.playlists.removeSong(playlistId, songId),
        'DELETE',
        asVoid,
        options,
    )

export const useGetContinueWatching = <TResponse = ContinueWatching[]>(
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(['continueWatching', 'getVideos'], API.continueWatching.getVideos, options)

export const useGetCollectionContent = <TResponse = unknown>(
    collectionId: string,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(
        ['collections', 'content', collectionId],
        API.collections.content(collectionId),
        options,
    )

export const useGetCollection = <TResponse = Collection>(
    collectionId: string,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(['collections', 'get', collectionId], API.collections.get(collectionId), options)

export const useGetCollectionMusicExtras = <TResponse = unknown>(
    collectionId: string,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(
        ['collections', 'musicExtras', collectionId],
        API.collections.musicExtras(collectionId),
        options,
    )

export const useGetPlaylistMusicExtras = <TResponse = unknown>(
    playlistId: string,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(
        ['playlists', 'musicExtras', playlistId],
        API.playlists.musicExtras(playlistId),
        options,
    )

/** Songs of an album or a playlist that have a music video */
export const useGetMusicVideos = <TResponse = unknown>(
    { albumId, playlistId }: ExtrasOwner,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(
        ['musicVideos', albumId, playlistId],
        playlistId
            ? API.playlists.musicVideos(playlistId)
            : API.albums.musicVideos(albumId ?? ''),
        options,
    )

/** How the lyrics of the songs of an album or a playlist are synced (only the songs that have them) */
export const useGetLyricsTimings = <TResponse = unknown>(
    { albumId, playlistId }: ExtrasOwner,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(
        ['lyricsTimings', albumId, playlistId],
        playlistId
            ? API.playlists.lyricsTimings(playlistId)
            : API.albums.lyricsTimings(albumId ?? ''),
        options,
    )

/** Live performances of the songs of an album or a playlist */
export const useGetLiveVersions = <TResponse = unknown>(
    { albumId, playlistId }: ExtrasOwner,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(
        ['liveVersions', albumId, playlistId],
        playlistId
            ? API.playlists.liveVersions(playlistId)
            : API.albums.liveVersions(albumId ?? ''),
        options,
    )

export const useGetMusicExtraPlaybackInfo = <TResponse = unknown>(
    { collectionId, albumId, playlistId }: ExtrasOwner,
    path: string,
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> => {
    const queryKey = ['musicExtraPlaybackInfo', collectionId, albumId, playlistId, path]
    const url = albumId
        ? API.albums.musicExtraPlaybackInfo(albumId)
        : playlistId
          ? API.playlists.musicExtraPlaybackInfo(playlistId)
          : API.collections.musicExtraPlaybackInfo(collectionId ?? '')

    return useApiQuery<TResponse>(queryKey, url, { ...options, params: { path }, queryKey })
}

export const useReorderCollectionContent = <TResponse = unknown, TBody = unknown>(
    collectionId: string,
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(
        ['collections', 'reorderContent', collectionId],
        API.collections.reorderContent(collectionId),
        'POST',
        asBody,
        options,
    )

export const useUpdateCollection = <TResponse = unknown, TBody = unknown>(
    collectionId: string,
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(
        ['collections', 'update', collectionId],
        API.collections.update(collectionId),
        'PATCH',
        asBody,
        options,
    )

export const useDeleteCollection = <TResponse = unknown>(
    collectionId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['collections', 'delete', collectionId],
        API.collections.delete(collectionId),
        'DELETE',
        asVoid,
        options,
    )

export const useGetAllCollections = <TResponse = unknown>(
    options?: QueryHookOptions<TResponse>,
): ApiQueryResult<TResponse> =>
    useApiQuery<TResponse>(['collections', 'getAll'], API.collections.getAll, options)

export const useCreateCollection = <TResponse = unknown, TBody = unknown>(
    options?: MutationHookOptions<TResponse, TBody>,
): ApiMutationResult<TResponse, TBody> =>
    useApiMutation<TResponse, TBody>(['collections', 'create'], API.collections.create, 'POST', asBody, options)

export const useAddMovieToCollection = <TResponse = unknown>(
    collectionId: string,
    movieId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['collections', 'addMovie', collectionId, movieId],
        API.collections.addMovie(collectionId, movieId),
        'POST',
        asVoid,
        options,
    )

export const useAddSeriesToCollection = <TResponse = unknown>(
    collectionId: string,
    seriesId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['collections', 'addSeries', collectionId, seriesId],
        API.collections.addSeries(collectionId, seriesId),
        'POST',
        asVoid,
        options,
    )

export const useAddAlbumToCollection = <TResponse = unknown>(
    collectionId: string,
    albumId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['collections', 'addAlbum', collectionId, albumId],
        API.collections.addAlbum(collectionId, albumId),
        'POST',
        asVoid,
        options,
    )

export const useRemoveMovieFromCollection = <TResponse = unknown>(
    collectionId: string,
    movieId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['collections', 'removeMovie', collectionId, movieId],
        API.collections.removeMovie(collectionId, movieId),
        'DELETE',
        asVoid,
        options,
    )

export const useRemoveSeriesFromCollection = <TResponse = unknown>(
    collectionId: string,
    seriesId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['collections', 'removeSeries', collectionId, seriesId],
        API.collections.removeSeries(collectionId, seriesId),
        'DELETE',
        asVoid,
        options,
    )

export const useRemoveAlbumFromCollection = <TResponse = unknown>(
    collectionId: string,
    albumId: string,
    options?: MutationHookOptions<TResponse, void>,
): ApiMutationResult<TResponse, void> =>
    useApiMutation<TResponse, void>(
        ['collections', 'removeAlbum', collectionId, albumId],
        API.collections.removeAlbum(collectionId, albumId),
        'DELETE',
        asVoid,
        options,
    )
