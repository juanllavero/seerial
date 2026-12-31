//#region IMPORTS

import { AddArtistToAlbumUseCase } from '@/api/v1/albums/application/usecases/AddArtistToAlbumUseCase';
import { CreateAlbumUseCase } from '@/api/v1/albums/application/usecases/CreateAlbumUseCase';
import { DeleteAlbumUseCase } from '@/api/v1/albums/application/usecases/DeleteAlbumUseCase';
import { EnrichAlbumUseCase } from '@/api/v1/albums/application/usecases/EnrichAlbumUseCase';
import { FindAlbumByIdUseCase } from '@/api/v1/albums/application/usecases/FindAlbumByIdUseCase';
import { FindAllAlbumsUseCase } from '@/api/v1/albums/application/usecases/FindAllAlbumsUseCase';
import { LocalizeAlbumNamesUseCase } from '@/api/v1/albums/application/usecases/LocalizeAlbumNamesUseCase';
import { UpdateAlbumUseCase } from '@/api/v1/albums/application/usecases/UpdateAlbumUseCase';
import { OnlineMusicMetadataAdapter } from '@/api/v1/albums/infrastructure/adapters/OnlineMusicMetadataAdapter';
import { AlbumsRepositoryImpl } from '@/api/v1/albums/infrastructure/persistence/repositories/AlbumsRepositoryImpl';
import { AddArtistUseCase } from '@/api/v1/artists/application/usecases/AddArtistUseCase';
import { DeleteArtistUseCase } from '@/api/v1/artists/application/usecases/DeleteArtistUseCase';
import { GetArtistByIdUseCase } from '@/api/v1/artists/application/usecases/GetArtistByIdUseCase';
import { UpdateArtistUseCase } from '@/api/v1/artists/application/usecases/UpdateArtistUseCase';
import { ArtistsRepositoryImpl } from '@/api/v1/artists/infrastructure/persistence/repositories/ArtistsRepositoryImpl';
import { PriorityTaskQueue } from '@/api/v1/catalog/application/services/PriorityTaskQueue';
import { DeezerCatalogAdapter } from '@/api/v1/catalog/infrastructure/adapters/deezer/DeezerCatalogAdapter';
import { LrclibLyricsAdapter } from '@/api/v1/catalog/infrastructure/adapters/lrclib/LrclibLyricsAdapter';
import { YtDlpAudioSourceAdapter } from '@/api/v1/catalog/infrastructure/adapters/ytdlp/YtDlpAudioSourceAdapter';
import { LibraryMatcherImpl } from '@/api/v1/catalog/infrastructure/persistence/repositories/LibraryMatcherImpl';
import { CatalogBrowser } from '@/api/v1/catalog/infrastructure/services/CatalogBrowser';
import { CatalogStreamService } from '@/api/v1/catalog/infrastructure/services/CatalogStreamService';
import { ExternalAudioService } from '@/api/v1/catalog/infrastructure/services/ExternalAudioService';
import { LibraryImportService } from '@/api/v1/catalog/infrastructure/services/LibraryImportService';
import { AddAlbumToCollectionUseCase } from '@/api/v1/collections/application/usecases/AddAlbumToCollectionUseCase';
import { AddLibraryToCollectionUseCase } from '@/api/v1/collections/application/usecases/AddLibraryUseCase';
import { AddMovieToCollectionUseCase } from '@/api/v1/collections/application/usecases/AddMovieToCollectionUseCase';
import { AddSeriesToCollectionUseCase } from '@/api/v1/collections/application/usecases/AddSeriesToCollectionUseCase';
import { CreateCollectionUseCase } from '@/api/v1/collections/application/usecases/CreateCollectionUseCase';
import { CreateCollectionWithItemUseCase } from '@/api/v1/collections/application/usecases/CreateCollectionWithItemUseCase';
import { DeleteCollectionUseCase } from '@/api/v1/collections/application/usecases/DeleteCollectionUseCase';
import { FindCollectionByIdUseCase } from '@/api/v1/collections/application/usecases/FindCollectionByIdUseCase';
import { FindCollectionsInLibraryUseCase } from '@/api/v1/collections/application/usecases/FindCollectionsInLibraryUseCase';
import { GetAllCollectionsUseCase } from '@/api/v1/collections/application/usecases/GetAllCollectionsUseCase';
import { GetCollectionContentUseCase } from '@/api/v1/collections/application/usecases/GetCollectionContentUseCase';
import { GetMusicExtraPlaybackInfoUseCase } from '@/api/v1/collections/application/usecases/GetMusicExtraPlaybackInfoUseCase';
import { GetMusicExtrasUseCase } from '@/api/v1/collections/application/usecases/GetMusicExtrasUseCase';
import { LinkCollectionLibrariesUseCase } from '@/api/v1/collections/application/usecases/LinkCollectionLibrariesUseCase';
import { RemoveAlbumFromCollectionUseCase } from '@/api/v1/collections/application/usecases/RemoveAlbumFromCollectionUseCase';
import { RemoveMovieFromCollectionUseCase } from '@/api/v1/collections/application/usecases/RemoveMovieFromCollectionUseCase';
import { RemoveSeriesFromCollectionUseCase } from '@/api/v1/collections/application/usecases/RemoveSeriesFromCollectionUseCase';
import { ReorderCollectionItemsUseCase } from '@/api/v1/collections/application/usecases/ReorderCollectionItemsUseCase';
import { UpdateCollectionUseCase } from '@/api/v1/collections/application/usecases/UpdateCollectionUseCase';
import { CollectionsRepositoryImpl } from '@/api/v1/collections/infrastructure/persistence/repositories/CollectionsRepositoryImpl';
import { CreateEpisodeUseCase } from '@/api/v1/episodes/application/usecases/CreateEpisodeUseCase';
import { DeleteEpisodeUseCase } from '@/api/v1/episodes/application/usecases/DeleteEpisodeUseCase';
import { FindEpisodeByIdUseCase } from '@/api/v1/episodes/application/usecases/FindEpisodeByIdUseCase';
import { FindEpisodeByPathUseCase } from '@/api/v1/episodes/application/usecases/FindEpisodeByPathUseCase';
import { FindEpisodesBySeasonIdUseCase } from '@/api/v1/episodes/application/usecases/FindEpisodesBySeasonIdUseCase';
import { SetEpisodeWatchStateUseCase } from '@/api/v1/episodes/application/usecases/SetEpisodeWatchStateUseCase';
import { UpdateEpisodeUseCase } from '@/api/v1/episodes/application/usecases/UpdateEpisodeUseCase';
import { EpisodeRepositoryImpl } from '@/api/v1/episodes/infrastructure/persistence/repositories/EpisodeRepositoryImpl';
import { DeleteLibraryUseCase } from '@/api/v1/libraries/application/usecases/DeleteLibraryUseCase';
import { AddAnalyzedFileUseCase } from '@/api/v1/libraries/application/usecases/files/AddAnalyzedFileUseCase';
import { RemoveAnalyzedFileUseCase } from '@/api/v1/libraries/application/usecases/files/RemoveAnalyzedFileUseCase';
import { AddAnalyzedFolderUseCase } from '@/api/v1/libraries/application/usecases/folders/AddAnalyzedFolderUseCase';
import { RemoveAnalyzedFolderUseCase } from '@/api/v1/libraries/application/usecases/folders/RemoveAnalyzedFolderUseCase';
import { GetLibrariesUseCase } from '@/api/v1/libraries/application/usecases/GetLibrariesUseCase';
import { GetLibraryByVideoIdUseCase } from '@/api/v1/libraries/application/usecases/GetLibraryByVideoIdUseCase';
import { GetLibraryContentUseCase } from '@/api/v1/libraries/application/usecases/GetLibraryContentUseCase';
import { GetLibraryUseCase } from '@/api/v1/libraries/application/usecases/GetLibraryUseCase';
import { ReorderLibrariesUseCase } from '@/api/v1/libraries/application/usecases/ReorderLibrariesUseCase';
import { ReorderLibraryItemsUseCase } from '@/api/v1/libraries/application/usecases/ReorderLibraryItemsUseCase';
import { ScanLibraryUseCase } from '@/api/v1/libraries/application/usecases/ScanLibraryUseCase';
import { UpdateLibraryUseCase } from '@/api/v1/libraries/application/usecases/UpdateLibraryUseCase';
import { LibrariesRepositoryImpl } from '@/api/v1/libraries/infrastructure/persistence/repositories/LibrariesRepositoryImpl';
import { DeleteMovieUseCase } from '@/api/v1/movies/application/usecases/DeleteMovieUseCase';
import { FindAllMoviesUseCase } from '@/api/v1/movies/application/usecases/FindAllMoviesUseCase';
import { FindMovieByIdUseCase } from '@/api/v1/movies/application/usecases/FindMovieByIdUseCase';
import { FindMovieByPathUseCase } from '@/api/v1/movies/application/usecases/FindMovieByPathUseCase';
import { RefreshMovieMetadataUseCase } from '@/api/v1/movies/application/usecases/RefreshMovieMetadataUseCase';
import { ScanMovieUseCase } from '@/api/v1/movies/application/usecases/ScanMovieUseCase';
import { SearchMovieMetadataUseCase } from '@/api/v1/movies/application/usecases/SearchMovieMetadataUseCase';
import { UpdateMovieIdUseCase } from '@/api/v1/movies/application/usecases/UpdateMovieIdUseCase';
import { UpdateMovieMetadataUseCase } from '@/api/v1/movies/application/usecases/UpdateMovieMetadataUseCase';
import { UpdateMovieUseCase } from '@/api/v1/movies/application/usecases/UpdateMoviesUseCase';
import { MoviesRepositoryImpl } from '@/api/v1/movies/infrastructure/persistence/repositories/MoviesRepositoryImpl';
import { GetMusicAlbumsUseCase } from '@/api/v1/music/application/usecases/GetMusicAlbumsUseCase';
import { GetMusicAlbumUseCase } from '@/api/v1/music/application/usecases/GetMusicAlbumUseCase';
import { GetMusicArtistsUseCase } from '@/api/v1/music/application/usecases/GetMusicArtistsUseCase';
import { GetMusicArtistUseCase } from '@/api/v1/music/application/usecases/GetMusicArtistUseCase';
import { GetMusicSongsUseCase } from '@/api/v1/music/application/usecases/GetMusicSongsUseCase';
import { GetRecentlyPlayedUseCase } from '@/api/v1/music/application/usecases/GetRecentlyPlayedUseCase';
import { PrepareMobileStreamUseCase } from '@/api/v1/music/application/usecases/PrepareMobileStreamUseCase';
import { RecordPlaysUseCase } from '@/api/v1/music/application/usecases/RecordPlaysUseCase';
import { MusicQueriesRepositoryImpl } from '@/api/v1/music/infrastructure/persistence/repositories/MusicQueriesRepositoryImpl';
import { PlayHistoryRepositoryImpl } from '@/api/v1/music/infrastructure/persistence/repositories/PlayHistoryRepositoryImpl';
import { MobileAudioServiceImpl } from '@/api/v1/music/infrastructure/services/MobileAudioServiceImpl';
import { AddSongToPlayListUseCase } from '@/api/v1/playlists/application/usecases/AddSongToPlayListUseCase';
import { CreatePlayListUseCase } from '@/api/v1/playlists/application/usecases/CreatePlayListUseCase';
import { DeletePlayListUseCase } from '@/api/v1/playlists/application/usecases/DeletePlayListUseCase';
import { FindAllPlayListsUseCase } from '@/api/v1/playlists/application/usecases/FindAllPlayListsUseCase';
import { FindPlayListByIdUseCase } from '@/api/v1/playlists/application/usecases/FindPlayListByIdUseCase';
import { FindPlayListsByLibraryUseCase } from '@/api/v1/playlists/application/usecases/FindPlayListsByLibraryUseCase';
import { RemoveFolderPlayListUseCase } from '@/api/v1/playlists/application/usecases/RemoveFolderPlayListUseCase';
import { RemoveSongFromPlayListUseCase } from '@/api/v1/playlists/application/usecases/RemoveSongFromPlayListUseCase';
import { ReorderPlayListSongsUseCase } from '@/api/v1/playlists/application/usecases/ReorderPlayListSongsUseCase';
import { ReorderPlayListsUseCase } from '@/api/v1/playlists/application/usecases/ReorderPlayListsUseCase';
import { ScanPlayListFoldersUseCase } from '@/api/v1/playlists/application/usecases/ScanPlayListFoldersUseCase';
import { UpdatePlayListUseCase } from '@/api/v1/playlists/application/usecases/UpdatePlayListUseCase';
import { PlayListRepositoryImpl } from '@/api/v1/playlists/infrastructure/persistence/repositories/PlayListRepositoryImpl';
import { CreateSeasonUseCase } from '@/api/v1/seasons/application/usecases/CreateSeasonUseCase';
import { DeleteSeasonUseCase } from '@/api/v1/seasons/application/usecases/DeleteSeasonsUseCase';
import { FindAllSeasonsUseCase } from '@/api/v1/seasons/application/usecases/FindAllSeasonsUseCase';
import { FindSeasonByIdUseCase } from '@/api/v1/seasons/application/usecases/FindSeasonByIdUseCase';
import { FindSeasonsBySeriesIdUseCase } from '@/api/v1/seasons/application/usecases/FindSeasonsBySeriesIdUseCase';
import { SetSeasonWatchStateUseCase } from '@/api/v1/seasons/application/usecases/SetSeasonWatchStateUseCase';
import { UpdateSeasonUseCase } from '@/api/v1/seasons/application/usecases/UpdateSeasonsUseCase';
import { SeasonsRepositoryImpl } from '@/api/v1/seasons/infrastructure/persistence/repositories/SeasonsRepositoryImpl';
import { CreateSeriesUseCase } from '@/api/v1/series/application/usecases/CreateSeriesUseCase';
import { DeleteSeriesUseCase } from '@/api/v1/series/application/usecases/DeleteSeriesUseCase';
import { FindAllSeriesUseCase } from '@/api/v1/series/application/usecases/FindAllSeriesUseCase';
import { FindSeriesByIdUseCase } from '@/api/v1/series/application/usecases/FindSeriesByIdUseCase';
import { ProcessEpisodeUseCase } from '@/api/v1/series/application/usecases/ProcessEpisodeUseCase';
import { RefreshMetadataUseCase } from '@/api/v1/series/application/usecases/RefreshMetadataUseCase';
import { ScanSeriesUseCase } from '@/api/v1/series/application/usecases/ScanSeriesUseCase';
import { UpdateEpisodeGroupUseCase } from '@/api/v1/series/application/usecases/UpdateEpisodeGroupUseCase';
import { UpdateSeriesMetadataUseCase } from '@/api/v1/series/application/usecases/UpdateSeriesMetadataUseCase';
import { UpdateSeriesUseCase } from '@/api/v1/series/application/usecases/UpdateSeriesUseCase';
import { UpdateShowIdUseCase } from '@/api/v1/series/application/usecases/UpdateShowIdUseCase';
import { SeriesRepositoryImpl } from '@/api/v1/series/infrastructure/persistence/repositories/SeriesRepositoryImpl';
import { CreateServerUseCase } from '@/api/v1/servers/application/usecases/CreateServerUseCase';
import { GetServerUseCase } from '@/api/v1/servers/application/usecases/GetServerUseCase';
import { UpdateServerUseCase } from '@/api/v1/servers/application/usecases/UpdateServerUseCase';
import { ServersRepositoryImpl } from '@/api/v1/servers/infrastructure/persistence/repositories/ServersRepositoryImpl';
import { ContentCleanupService } from '@/api/v1/shared/application/services/ContentCleanupService';
import { setLocalImage } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { LocalizeLooseSongsUseCase } from '@/api/v1/songs/application/usecases/LocalizeLooseSongsUseCase';
import { CreateSongUseCase } from '@/api/v1/songs/application/usecases/CreateSongUseCase';
import { DeleteSongUseCase } from '@/api/v1/songs/application/usecases/DeleteSongUseCase';
import { FindSongByAnyFilePathUseCase } from '@/api/v1/songs/application/usecases/FindSongByAnyFilePathUseCase';
import { FindSongByIdUseCase } from '@/api/v1/songs/application/usecases/FindSongByIdUseCase';
import { FindSongByPathUseCase } from '@/api/v1/songs/application/usecases/FindSongByPathUseCase';
import { FindSongsByAlbumIdUseCase } from '@/api/v1/songs/application/usecases/FindSongsByAlbumIdUseCase';
import { RefreshMusicMetadataUseCase } from '@/api/v1/songs/application/usecases/RefreshMusicMetadataUseCase';
import { ScanMusicUseCase } from '@/api/v1/songs/application/usecases/ScanSongsUseCase';
import { UpdateSongUseCase } from '@/api/v1/songs/application/usecases/UpdateSongUseCase';
import { SongsRepositoryImpl } from '@/api/v1/songs/infrastructure/persistence/repositories/SongsRepositoryImpl';
import { AuthenticateUserUseCase } from '@/api/v1/users/application/usecases/AuthenticateUserUseCase';
import { CreateUserUseCase } from '@/api/v1/users/application/usecases/CreateUserUseCase';
import { DeleteUserUseCase } from '@/api/v1/users/application/usecases/DeleteUserUseCase';
import { GetAllUsersUseCase } from '@/api/v1/users/application/usecases/GetAllUsersUseCase';
import { RevokeUserSessionsUseCase } from '@/api/v1/users/application/usecases/RevokeUserSessionsUseCase';
import { UpdateUserUseCase } from '@/api/v1/users/application/usecases/UpdateUserUseCase';
import { UsersRepositoryImpl } from '@/api/v1/users/infrastructure/persistence/repositories/UsersRepositoryImpl';
import { CreateVideoAsEpisodeUseCase } from '@/api/v1/videos/application/usecases/CreateVideoAsEpisodeUseCase';
import { DeleteVideoUseCase } from '@/api/v1/videos/application/usecases/DeleteVideoUseCase';
import { FindVideoByEpisodeIdUseCase } from '@/api/v1/videos/application/usecases/FindVideoByEpisodeIdUseCase';
import { FindVideoByIdUseCase } from '@/api/v1/videos/application/usecases/FindVideoByIdUseCase';
import { FindVideoByMovieIdUseCase } from '@/api/v1/videos/application/usecases/FindVideoByMovieIdUseCase';
import { FindVideoByPathUseCase } from '@/api/v1/videos/application/usecases/FindVideoByPathUseCase';
import { GetVideoPlaybackInfoUseCase } from '@/api/v1/videos/application/usecases/GetVideoPlaybackInfoUseCase';
import { UpdateMediaInfoUseCase } from '@/api/v1/videos/application/usecases/UpdateMediaInfoUseCase';
import { UpdateVideoUseCase } from '@/api/v1/videos/application/usecases/UpdateVideosUseCase';
import { VideosRepositoryImpl } from '@/api/v1/videos/infrastructure/persistence/repositories/VideosRepositoryImpl';
import { VideoExtractionServiceImpl } from '@/api/v1/videos/infrastructure/services/VideoExtractionServiceImpl';
import { AddContinueWatchingVideoUseCase } from '@/api/v1/watch-lists/application/usecases/AddContinueWatchingVideoUseCase';
import { AddMovieToWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/AddMovieToWatchListUseCase';
import { AddSeasonToWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/AddSeasonToWatchListUseCase';
import { AddSeriesToWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/AddSeriesToWatchListUseCase';
import { AddVideoToWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/AddVideoToWatchListUseCase';
import { ClearContinueWatchingUseCase } from '@/api/v1/watch-lists/application/usecases/ClearContinueWatchingUseCase';
import { GetContinueWatchingVideosUseCase } from '@/api/v1/watch-lists/application/usecases/GetContinueWatchingVideosUseCase';
import { GetCurrentEpisodeUseCase as GetCurrentWatchListEpisodeUseCase } from '@/api/v1/watch-lists/application/usecases/GetCurrentEpisodeUseCase';
import { GetCurrentSeasonUseCase } from '@/api/v1/watch-lists/application/usecases/GetCurrentlSeasonUseCase';
import { GetCurrentVideoUseCase as GetCurrentWatchListVideoUseCase } from '@/api/v1/watch-lists/application/usecases/GetCurrentVideoUseCase';
import { RemoveContinueWatchingVideoUseCase } from '@/api/v1/watch-lists/application/usecases/RemoveContinueWatchingVideoUseCase';
import { RemoveMovieFromWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/RemoveMovieFromWatchListUseCase';
import { RemoveSeasonFromWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/RemoveSeasonFromWatchListUseCase';
import { RemoveSeriesFromWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/RemoveSeriesFromWatchListUseCase';
import { RemoveVideoFromWatchListUseCase } from '@/api/v1/watch-lists/application/usecases/RemoveVideoFromWatchListUseCase';
import { UpdateWatchStateUseCase } from '@/api/v1/watch-lists/application/usecases/UpdateWatchStateUseCase';
import { WatchListRepositoryImpl } from '@/api/v1/watch-lists/infrastructure/persistence/repositories/WatchListRepositoryImpl';
import { AudioProcessingServiceImpl } from '../../../../songs/infrastructure/services/AudioProcessingServiceImpl';
import { OfflineMediaService } from '../../../../videos/infrastructure/services/offline/OfflineMediaService';
import { HlsSessionManager } from '../../../../videos/infrastructure/services/transcoding/HlsSessionManager';
import { VideoProcessingServiceImpl } from '../../../../videos/infrastructure/services/VideoProcessingServiceImpl';
import { ExternalSearchService } from '../../services/ExternalSearchService';
import { LocalLibrarySearchService } from '../../services/LocalLibrarySearchService';
import { SearchNavigationDetailsService } from '../../services/SearchNavigationDetailsService';
import { DownloaderServiceImpl } from '../downloader/DownloaderServiceImpl';
import { FileSystemServiceImpl } from '../filesystem/FileSystemServiceImpl';
import { ImageProcessingServiceImpl } from '../image-processing/ImageProcessingServiceImpl';
import { IMDBScoreServiceImpl } from '../imdb-score/IMDBScoreServiceImpl';
import { MediaInfoServiceImpl } from '../media-info/MediaInfoServiceImpl';
import { MetadataProviderImpl } from '../metadata/MetadataProviderImpl';
import { TMDbApiClient } from '../metadata/TMDbApiClient';
import { NotificationServiceImpl } from '../notification/NotificationServiceImpl';

//#endregion

// Services
export const imdbScoreService = new IMDBScoreServiceImpl();
export const videoExtractionService = new VideoExtractionServiceImpl();
export const fileSystemService = new FileSystemServiceImpl();
export const mediaInfoService = new MediaInfoServiceImpl();
export const audioProcessingService = new AudioProcessingServiceImpl();
export const mobileAudioService = new MobileAudioServiceImpl();
export const notificationService = new NotificationServiceImpl();
export const downloaderService = new DownloaderServiceImpl();
export const externalSearchService = new ExternalSearchService();
export const localLibrarySearchService = new LocalLibrarySearchService();
export const videoProcessingService = new VideoProcessingServiceImpl();
export const videoTranscodingService = new HlsSessionManager();
export const offlineMediaService = new OfflineMediaService();
export const imageProcessingService = new ImageProcessingServiceImpl(fileSystemService);
export const contentCleanupService = new ContentCleanupService(fileSystemService);

// Providers
export const tmdbApiClient = new TMDbApiClient();
export const metadataProvider = new MetadataProviderImpl(tmdbApiClient);

// Repositories
export const librariesRepo = new LibrariesRepositoryImpl();
export const searchNavigationDetailsService = new SearchNavigationDetailsService(librariesRepo);
export const moviesRepo = new MoviesRepositoryImpl();
export const seriesRepo = new SeriesRepositoryImpl();
export const albumsRepo = new AlbumsRepositoryImpl();
export const seasonsRepo = new SeasonsRepositoryImpl();
export const episodesRepo = new EpisodeRepositoryImpl();
export const videosRepo = new VideosRepositoryImpl();
export const songsRepo = new SongsRepositoryImpl();
export const artistsRepo = new ArtistsRepositoryImpl();
export const collectionsRepo = new CollectionsRepositoryImpl();
export const watchListRepo = new WatchListRepositoryImpl();
export const playlistRepo = new PlayListRepositoryImpl();
export const serversRepo = new ServersRepositoryImpl();
export const usersRepo = new UsersRepositoryImpl();
export const musicQueries = new MusicQueriesRepositoryImpl();
export const playHistory = new PlayHistoryRepositoryImpl();

// Public music catalog (mobile client)
export const catalogProvider = new DeezerCatalogAdapter();
export const catalogLyricsProvider = new LrclibLyricsAdapter();
export const libraryMatcher = new LibraryMatcherImpl();
/** yt-dlp processes for catalog audio: playback first, then prefetch, then library downloads */
export const catalogAudioQueue = new PriorityTaskQueue(2);
export const externalAudioService = new ExternalAudioService(
  new YtDlpAudioSourceAdapter(),
  catalogAudioQueue,
);
export const libraryImportService = new LibraryImportService(
  catalogProvider,
  externalAudioService,
  catalogLyricsProvider,
  libraryMatcher,
);
export const catalogBrowser = new CatalogBrowser(
  catalogProvider,
  libraryMatcher,
  catalogLyricsProvider,
  playHistory,
  (ids) => libraryImportService.getStates(ids),
);
export const catalogStreamService = new CatalogStreamService(
  catalogProvider,
  libraryMatcher,
  externalAudioService,
  mobileAudioService,
  // Resolved when called: `useCases` is defined below
  () => useCases.prepareMobileStream(),
);

// Use cases factories
// One provider for all: its queues keep the requests to each service within its limits
const musicMetadata = new OnlineMusicMetadataAdapter();
// One instance: it remembers the albums being completed
const enrichAlbum = new EnrichAlbumUseCase(
  albumsRepo,
  artistsRepo,
  librariesRepo,
  musicMetadata,
  notificationService,
  (albumId, url) => setLocalImage('album', albumId, 'coverSrc', url),
);

// One instance: it remembers the albums being looked up
const localizeAlbumNames = new LocalizeAlbumNamesUseCase(
  albumsRepo,
  songsRepo,
  artistsRepo,
  musicMetadata,
  notificationService,
);

const localizeLooseSongs = new LocalizeLooseSongsUseCase(songsRepo, musicMetadata);

export const useCases = {
  // Servers
  createServer: () => new CreateServerUseCase(serversRepo),
  getServer: () => new GetServerUseCase(serversRepo),
  updateServer: () => new UpdateServerUseCase(serversRepo),

  // Users
  authenticateUser: () => new AuthenticateUserUseCase(usersRepo),
  createUser: () => new CreateUserUseCase(usersRepo),
  deleteUser: () => new DeleteUserUseCase(usersRepo),
  updateUser: () => new UpdateUserUseCase(usersRepo),
  getAllUsers: () => new GetAllUsersUseCase(usersRepo),
  revokeUserSessions: () => new RevokeUserSessionsUseCase(usersRepo),

  // Libraries
  deleteLibrary: () => new DeleteLibraryUseCase(librariesRepo, seriesRepo, moviesRepo, albumsRepo),
  updateLibrary: () => new UpdateLibraryUseCase(librariesRepo),

  reorderLibraries: () => new ReorderLibrariesUseCase(librariesRepo),
  reorderLibraryItems: () => new ReorderLibraryItemsUseCase(librariesRepo),

  getLibraries: () => new GetLibrariesUseCase(librariesRepo),
  getLibrary: () => new GetLibraryUseCase(librariesRepo),
  getLibraryByVideoId: () => new GetLibraryByVideoIdUseCase(librariesRepo),
  getLibraryContent: () => new GetLibraryContentUseCase(librariesRepo),

  scanLibrary: () => new ScanLibraryUseCase(fileSystemService, librariesRepo),

  addAnalyzedFile: () => new AddAnalyzedFileUseCase(librariesRepo),
  removeAnalyzedFile: () => new RemoveAnalyzedFileUseCase(librariesRepo),

  addAnalyzedFolder: () => new AddAnalyzedFolderUseCase(librariesRepo),
  removeAnalyzedFolder: () => new RemoveAnalyzedFolderUseCase(librariesRepo),

  // Collections
  getAllCollections: () => new GetAllCollectionsUseCase(collectionsRepo),
  getAllCollectionsInLibrary: () => new FindCollectionsInLibraryUseCase(collectionsRepo),
  getCollectionById: () => new FindCollectionByIdUseCase(collectionsRepo),
  getCollectionContent: () => new GetCollectionContentUseCase(librariesRepo),
  addCollection: () => new CreateCollectionUseCase(collectionsRepo),
  createCollectionWithItem: () => new CreateCollectionWithItemUseCase(collectionsRepo),
  deleteCollection: () => new DeleteCollectionUseCase(collectionsRepo),
  updateCollection: () => new UpdateCollectionUseCase(collectionsRepo),
  linkCollectionLibraries: () => new LinkCollectionLibrariesUseCase(collectionsRepo),
  getMusicExtras: () => new GetMusicExtrasUseCase(videoExtractionService),
  getMusicExtraPlaybackInfo: () =>
    new GetMusicExtraPlaybackInfoUseCase(
      new FindCollectionByIdUseCase(collectionsRepo),
      new GetLibraryUseCase(librariesRepo),
      new FindAlbumByIdUseCase(albumsRepo),
      new FindPlayListByIdUseCase(playlistRepo),
    ),
  reorderCollectionItems: () => new ReorderCollectionItemsUseCase(collectionsRepo),
  addLibraryToCollection: () => new AddLibraryToCollectionUseCase(collectionsRepo),
  addAlbumToCollection: () => new AddAlbumToCollectionUseCase(collectionsRepo),
  addMovieToCollection: () => new AddMovieToCollectionUseCase(collectionsRepo),
  addSeriesToCollection: () => new AddSeriesToCollectionUseCase(collectionsRepo),
  removeMovieFromCollection: () => new RemoveMovieFromCollectionUseCase(collectionsRepo),
  removeSeriesFromCollection: () => new RemoveSeriesFromCollectionUseCase(collectionsRepo),
  removeAlbumFromCollection: () => new RemoveAlbumFromCollectionUseCase(collectionsRepo),

  // Series
  getSeries: () => new FindAllSeriesUseCase(seriesRepo),
  getSeriesById: () => new FindSeriesByIdUseCase(seriesRepo),
  createSeries: () => new CreateSeriesUseCase(seriesRepo),
  updateSeries: () => new UpdateSeriesUseCase(seriesRepo),
  deleteSeries: () => new DeleteSeriesUseCase(seriesRepo),
  deleteSeriesData: () => new DeleteSeriesUseCase(seriesRepo),

  processEpisode: () => new ProcessEpisodeUseCase(mediaInfoService),
  refreshSeriesMetadata: () => new RefreshMetadataUseCase(metadataProvider),
  scanSeries: () =>
    new ScanSeriesUseCase(
      fileSystemService,
      librariesRepo,
      seriesRepo,
      seasonsRepo,
      videosRepo,
      episodesRepo,
      metadataProvider,
      notificationService,
    ),
  updateSeriesMetadata: () => new UpdateSeriesMetadataUseCase(seriesRepo),
  updateShowId: () => new UpdateShowIdUseCase(),
  updateEpisodeGroup: () =>
    new UpdateEpisodeGroupUseCase(
      seriesRepo,
      seasonsRepo,
      librariesRepo,
      metadataProvider,
      notificationService,
    ),

  // Seasons
  getSeasonsBySeriesId: () => new FindSeasonsBySeriesIdUseCase(seasonsRepo),
  createSeason: () => new CreateSeasonUseCase(seasonsRepo),
  getSeasonById: () => new FindSeasonByIdUseCase(seasonsRepo),
  getSeasons: () => new FindAllSeasonsUseCase(seasonsRepo),
  updateSeason: () => new UpdateSeasonUseCase(seasonsRepo),
  deleteSeason: () => new DeleteSeasonUseCase(seasonsRepo),

  // Movies
  getMovies: () => new FindAllMoviesUseCase(moviesRepo),
  getMoviebyId: () => new FindMovieByIdUseCase(moviesRepo),
  getMovieByPath: () => new FindMovieByPathUseCase(moviesRepo),
  updateMovie: () => new UpdateMovieUseCase(moviesRepo),
  deleteMovie: () => new DeleteMovieUseCase(librariesRepo, moviesRepo),
  deleteMovieData: () => new DeleteMovieUseCase(librariesRepo, moviesRepo),

  updateMovieMetadata: () => new UpdateMovieMetadataUseCase(metadataProvider, moviesRepo),
  searchMovieMetadata: () => new SearchMovieMetadataUseCase(),
  refreshMovieMetadata: () => new RefreshMovieMetadataUseCase(),
  scanMovie: () =>
    new ScanMovieUseCase(
      fileSystemService,
      librariesRepo,
      moviesRepo,
      videosRepo,
      collectionsRepo,
      metadataProvider,
      notificationService,
    ),
  updateMovieId: () => new UpdateMovieIdUseCase(),

  // Albums
  getAlbums: () => new FindAllAlbumsUseCase(albumsRepo),
  getAlbumById: () => new FindAlbumByIdUseCase(albumsRepo),
  enrichAlbum: () => enrichAlbum,
  createAlbum: () => new CreateAlbumUseCase(albumsRepo),
  deleteAlbum: () => new DeleteAlbumUseCase(albumsRepo),
  updateAlbum: () => new UpdateAlbumUseCase(albumsRepo),
  addArtistToAlbum: () => new AddArtistToAlbumUseCase(albumsRepo),

  // Artists
  addArtist: () => new AddArtistUseCase(artistsRepo),
  getArtistById: () => new GetArtistByIdUseCase(artistsRepo),
  deleteArtist: () => new DeleteArtistUseCase(artistsRepo),
  updateArtist: () => new UpdateArtistUseCase(artistsRepo),

  // Songs
  getSongById: () => new FindSongByIdUseCase(songsRepo),
  getSongsByAlbum: () => new FindSongsByAlbumIdUseCase(songsRepo),
  getSongByPath: () => new FindSongByPathUseCase(songsRepo),
  getSongByAnyFilePath: () => new FindSongByAnyFilePathUseCase(songsRepo),
  createSong: () => new CreateSongUseCase(songsRepo),
  deleteSong: () => new DeleteSongUseCase(songsRepo),
  updateSong: () => new UpdateSongUseCase(songsRepo),
  refreshMusicMetadata: () =>
    new RefreshMusicMetadataUseCase(
      fileSystemService,
      songsRepo,
      albumsRepo,
      artistsRepo,
      playlistRepo,
      notificationService,
    ),
  scanMusic: () =>
    new ScanMusicUseCase(
      fileSystemService,
      librariesRepo,
      albumsRepo,
      songsRepo,
      artistsRepo,
      collectionsRepo,
      notificationService,
      localizeAlbumNames,
    ),

  // Music (mobile client)
  getMusicAlbums: () => new GetMusicAlbumsUseCase(musicQueries),
  getMusicAlbum: () => new GetMusicAlbumUseCase(musicQueries),
  getMusicArtists: () => new GetMusicArtistsUseCase(musicQueries),
  getMusicArtist: () => new GetMusicArtistUseCase(musicQueries),
  getMusicSongs: () => new GetMusicSongsUseCase(musicQueries),
  prepareMobileStream: () =>
    new PrepareMobileStreamUseCase((id) => songsRepo.findById(id), mobileAudioService),
  recordPlays: () => new RecordPlaysUseCase(playHistory),
  getRecentlyPlayed: () => new GetRecentlyPlayedUseCase(playHistory),

  // Episodes
  getEpisodesBySeasonId: () => new FindEpisodesBySeasonIdUseCase(episodesRepo),
  createEpisode: () => new CreateEpisodeUseCase(episodesRepo),
  getEpisodeById: () => new FindEpisodeByIdUseCase(episodesRepo),
  getEpisodeByPath: () => new FindEpisodeByPathUseCase(episodesRepo),
  updateEpisode: () => new UpdateEpisodeUseCase(episodesRepo),
  deleteEpisode: () => new DeleteEpisodeUseCase(episodesRepo),

  setSeasonWatchState: () =>
    new SetSeasonWatchStateUseCase(seasonsRepo, seriesRepo, videosRepo, watchListRepo),

  setEpisodeWatchState: () =>
    new SetEpisodeWatchStateUseCase(
      episodesRepo,
      seasonsRepo,
      seriesRepo,
      videosRepo,
      watchListRepo,
    ),

  // Videos
  getVideoByPath: () => new FindVideoByPathUseCase(videosRepo),
  getVideoById: () => new FindVideoByIdUseCase(videosRepo),
  getVideoByEpisodeId: () => new FindVideoByEpisodeIdUseCase(videosRepo),
  getVideoByMovieId: () => new FindVideoByMovieIdUseCase(videosRepo),
  getVideoPlaybackInfo: () => new GetVideoPlaybackInfoUseCase(videosRepo),
  updateVideo: () => new UpdateVideoUseCase(videosRepo),
  updateMediaInfo: () => new UpdateMediaInfoUseCase(videosRepo),
  addVideoAsEpisode: () => new CreateVideoAsEpisodeUseCase(videosRepo),
  deleteVideo: () => new DeleteVideoUseCase(videosRepo, librariesRepo),

  // Playlists
  getPlayLists: () => new FindAllPlayListsUseCase(playlistRepo),
  getPlayListById: () => new FindPlayListByIdUseCase(playlistRepo),
  createPlayList: () => new CreatePlayListUseCase(playlistRepo),
  updatePlayList: () => new UpdatePlayListUseCase(playlistRepo),
  deletePlayList: () => new DeletePlayListUseCase(playlistRepo),
  addSongToPlayList: () => new AddSongToPlayListUseCase(playlistRepo),
  reorderPlayListSongs: () => new ReorderPlayListSongsUseCase(playlistRepo),
  reorderPlayLists: () => new ReorderPlayListsUseCase(playlistRepo),
  removeSongFromPlayList: () => new RemoveSongFromPlayListUseCase(playlistRepo, songsRepo),
  getPlayListsByLibrary: () => new FindPlayListsByLibraryUseCase(playlistRepo),
  removeFolderPlayList: () => new RemoveFolderPlayListUseCase(playlistRepo, songsRepo),
  scanPlayListFolders: () =>
    new ScanPlayListFoldersUseCase(
      fileSystemService,
      librariesRepo,
      playlistRepo,
      songsRepo,
      notificationService,
      localizeLooseSongs,
    ),

  // ContinueWatching
  addVideoToContinueWatching: () => new AddContinueWatchingVideoUseCase(watchListRepo),
  removeVideoFromContinueWatching: () => new RemoveContinueWatchingVideoUseCase(watchListRepo),
  removeAllFromContinueWatching: () => new ClearContinueWatchingUseCase(watchListRepo),
  getContinueWatchingVideos: () => new GetContinueWatchingVideosUseCase(watchListRepo),

  // WatchLists
  addVideoToWatchList: () => new AddVideoToWatchListUseCase(watchListRepo),
  removeVideoFromWatchList: () => new RemoveVideoFromWatchListUseCase(watchListRepo),
  addMovieToWatchList: () => new AddMovieToWatchListUseCase(watchListRepo),
  removeMovieFromWatchList: () => new RemoveMovieFromWatchListUseCase(watchListRepo),
  addSeasonToWatchList: () => new AddSeasonToWatchListUseCase(watchListRepo),
  removeSeasonFromWatchList: () => new RemoveSeasonFromWatchListUseCase(watchListRepo),
  addSeriesToWatchList: () => new AddSeriesToWatchListUseCase(watchListRepo),
  removeSeriesFromWatchList: () => new RemoveSeriesFromWatchListUseCase(watchListRepo),
  updateWatchStateUseCase: () => new UpdateWatchStateUseCase(watchListRepo),
  getCurrentlyWatchingSeason: () => new GetCurrentSeasonUseCase(watchListRepo),
  getCurrentlyWatchingEpisode: () => new GetCurrentWatchListEpisodeUseCase(watchListRepo),
  getCurrentlyWatchingVideo: () => new GetCurrentWatchListVideoUseCase(watchListRepo),
};
