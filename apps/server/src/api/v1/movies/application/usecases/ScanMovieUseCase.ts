import path from 'node:path';
import { type Video, VideoType } from '@seerial/domain';
import type { MovieResponse } from 'moviedb-promise';
import type { CollectionsRepositoryPort } from '@/api/v1/collections/application/ports/CollectionsRepositoryPort';
import type { Collection } from '@/api/v1/collections/domain/Collection';
import type { LibrariesRepositoryPort } from '@/api/v1/libraries/application/ports/LibrariesRepositoryPort';
import type { Library } from '@/api/v1/libraries/domain/Library';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import type { MetadataProviderPort } from '@/api/v1/shared/application/ports/MetadataProviderPort';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';
import { downloaderService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  getMediaInfo,
  getOnlyRuntime,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/mediaInfo';
import { syncContentImages } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { isThemeVideoFile } from '@/api/v1/shared/infrastructure/services/artwork/themeFileNames';
import { extractNameAndYear } from '@/api/v1/shared/infrastructure/services/FileSearchService';
import { WriteQueue } from '@/api/v1/shared/infrastructure/services/WriteQueue';
import type { VideoRepositoryPort } from '@/api/v1/videos/application/ports/VideosRepositoryPort';
import logger from '@/utils/logger';
import { getFileName } from '@/utils/utils';
import type { Movie } from '../../domain/Movie';
import type { MoviesRepositoryPort } from '../ports/MoviesRepositoryPort';
import { findMovie } from '../services/movieMatching';

/** Videos named as extras: the suffixes of Plex and Jellyfin, and the clips of disc menus */
const isExtraFile = (file: string) => {
  const name = path.parse(file).name;
  return (
    /-(trailer|sample|scene|clip|interview|behindthescenes|deleted|deletedscene|featurette|short|other|extra)$/i.test(
      name,
    ) || /^(background|menu|trailer|sample)$/i.test(name)
  );
};

export class ScanMovieUseCase {
  private readonly writeQueue = new WriteQueue();

  constructor(
    private readonly filesManager: FileSystemServicePort,
    private readonly librariesRepo: LibrariesRepositoryPort,
    private readonly movieRepository: MoviesRepositoryPort,
    private readonly videoRepo: VideoRepositoryPort,
    private readonly collectionRepo: CollectionsRepositoryPort,
    private readonly metadataProvider: MetadataProviderPort,
    private readonly notificationService: NotificationServicePort,
  ) {}

  async execute(library: Library, root: string): Promise<void> {
    logger.info({ libraryId: library.id, root }, 'Starting movies scan execution');

    const isFolder = await this.filesManager.isFolder(root);

    // Edge case: Root is a direct file
    if (!isFolder) {
      if (this.filesManager.isVideoFile(root)) {
        // Single file: write directly through queue
        await this.writeQueue.enqueue(async () => {
          await this.processMovieFolder(library, root, [root], []);
        });

        // Update the library at the end of the global process
        await this.updateLibraryHelper(library);
      }

      logger.info({ libraryId: library.id, root }, 'Added single file as movie');

      return;
    }

    // Analyze folder structure
    const contents = await this.filesManager.getFilesInFolder(root);

    // Filter which ones are folders to decide if it's a Collection or a Movie
    const subFolders = await Promise.all(
      contents.map(async (f) => ({
        path: path.join(root, f.name),
        isDir: await this.filesManager.isFolder(path.join(root, f.name)),
      })),
    );
    // Media folders held the images, theme and background video in previous versions: not content
    const validFolders = subFolders
      .filter((f) => f.isDir && getFileName(f.path).toLowerCase() !== 'media')
      .map((f) => f.path);

    // Decision logic: Is it a movie collection or a single movie with folders?
    // We assume that if there are folders inside, it's a collection, UNLESS the folder is named "extras".
    const hasSubFolders = validFolders.length > 0;
    const isMovieFolder = !hasSubFolders || validFolders.every((f) => this.isExtrasFolder(f));

    if (isMovieFolder) {
      // Strategy: Single Movie
      await this.handleSingleMovieScan(library, root);

      logger.info({ libraryId: library.id, root }, 'Added single folder as movie');
    } else {
      // Strategy: Collection (Multiple movie folders)
      await this.handleCollectionScan(library, root, validFolders);

      logger.info({ libraryId: library.id, root }, 'Added multiple folders as collection');
    }

    // Update the library at the end of the global process
    await this.updateLibraryHelper(library);
  }

  //#region SCANNING STRATEGIES

  private async handleSingleMovieScan(library: Library, root: string): Promise<void> {
    const { mainFiles, extraFiles } = await this.detectMovieFiles(root);

    if (mainFiles.length === 0) {
      logger.info({ libraryId: library.id, root }, 'Skipping movie folder with no video files');
      return;
    }

    await this.writeQueue.enqueue(async () => {
      await this.processMovieFolder(library, root, mainFiles, extraFiles);
    });
  }

  private async handleCollectionScan(
    library: Library,
    root: string,
    folders: string[],
  ): Promise<void> {
    const collectionTitle = getFileName(root);

    // Create or retrieve collection, unless the user has moved every movie to other collections
    const collection = await this.writeQueue.enqueue(async () => {
      let coll = await this.collectionRepo.getByName(collectionTitle);
      if (!(await this.hasFolderCollectionMovies(library, folders, coll?.id))) return undefined;
      if (!coll) {
        coll = await this.collectionRepo.add({ title: collectionTitle });
      }
      if (coll) {
        await this.collectionRepo.addLibrary(library.id, coll.id);
      }
      return coll;
    });

    if (collection === null) {
      logger.error({ root }, 'Failed to process collection');
      return;
    }

    this.notificationService.mutateLibrary(library.id);

    // Read: detect files concurrently (no DB writes)
    const detectionTasks = folders.map((folder) => this.detectMovieFiles(folder));
    const detectionResults = await Promise.all(detectionTasks);

    // Write: process movies sequentially through queue
    for (let i = 0; i < folders.length; i++) {
      const { mainFiles, extraFiles } = detectionResults[i];

      if (mainFiles.length > 0) {
        await this.writeQueue.enqueue(async () => {
          await this.processMovieFolder(library, folders[i], mainFiles, extraFiles, collection);
        });
      }
    }

    // The images the user has in the folder of the collection
    if (collection) await syncContentImages('collection', collection.id);
  }

  /** True when a movie of the folder is new, has no collection or is in the one of the folder */
  private async hasFolderCollectionMovies(
    library: Library,
    folders: string[],
    collectionId?: string,
  ): Promise<boolean> {
    for (const folder of folders) {
      const movieId = library.analyzedFolders[folder];
      const movie = movieId ? await this.movieRepository.findById(movieId) : null;
      if (!movie || this.belongsToFolder(movie, collectionId)) return true;
    }
    return false;
  }

  private belongsToFolder(movie: Movie, collectionId?: string): boolean {
    const current = (movie as Movie & { collectionId?: string | null }).collectionId;
    return !current || current === collectionId;
  }

  //#endregion

  /**
   * Detects main and extra files based on the folder structure.
   */
  private async detectMovieFiles(
    root: string,
  ): Promise<{ mainFiles: string[]; extraFiles: string[] }> {
    const allFiles = await this.filesManager.getFilesInFolder(root);
    const mainFiles: string[] = [];
    const extraFiles: string[] = [];

    // Files in the root of the folder
    for (const file of allFiles) {
      const fullPath = path.join(root, file.name);
      if (await this.filesManager.isFolder(fullPath)) {
        // If it's an "extras" folder, scan inside
        if (this.isExtrasFolder(fullPath)) {
          const extrasInFolder = await this.filesManager.getValidVideoFiles(fullPath);
          extraFiles.push(...extrasInFolder);
        }
      } else {
        if (this.filesManager.isVideoFile(fullPath) && !isThemeVideoFile(fullPath)) {
          mainFiles.push(fullPath);
        }
      }
    }
    // Clips next to the movie ("-short", "menu") are not versions of it
    const clips = mainFiles.filter((file) => isExtraFile(file));
    if (clips.length === mainFiles.length) return { mainFiles, extraFiles };
    return {
      mainFiles: mainFiles.filter((file) => !clips.includes(file)),
      extraFiles: [...extraFiles, ...clips],
    };
  }

  /**
   * Processes a single movie folder
   * @param library Library to add movie to
   * @param folderPath Path to folder
   * @param mainFiles Main video files
   * @param extraFiles Extra video files
   * @param collection Collection to add movie to (if any)
   * @returns
   */
  private async processMovieFolder(
    library: Library,
    folderPath: string,
    mainFiles: string[],
    extraFiles: string[],
    folderCollection?: Collection,
  ) {
    // Get or create movie
    const movie = await this.getOrCreateMovie(library, folderPath);
    if (!movie) return;

    const collection =
      folderCollection && this.belongsToFolder(movie, folderCollection.id)
        ? folderCollection
        : undefined;

    // A single movie at the root of the library is a file, so its name has an extension. The
    // names of folders can have dots that are part of the title
    const folderName =
      mainFiles[0] === folderPath ? getFileName(folderPath) : path.basename(folderPath);
    const [name, year] = extractNameAndYear(folderName);

    // A movie already identified keeps its identification: searching again would undo the
    // corrections of the user
    const movieMetadata =
      movie.themdbId > 0
        ? await this.getMovieMetadata(movie.themdbId, library.language)
        : await this.identifyMovie(folderName, mainFiles, library.language);

    if (movieMetadata) {
      await this.metadataProvider
        .updateMovieMetadata(movie, movieMetadata, library.language, collection)
        .catch((err) => logger.error({ err, movieId: movie.id }, 'Failed update metadata'));
    } else {
      // Fallback: use filename
      if (!movie.name) {
        // Only if it doesn't already have a name
        movie.name = name;
        movie.year = year !== '1' ? year : '';
        await this.movieRepository.update(movie.id, movie);
      }
    }

    // Partial notification for UI
    this.notificationService.mutateMovie(movie);

    // Download main theme in parallel
    downloaderService.autoDownloadFirstAudioResult(`${movie.name} main theme`, 'movie', movie, {
      id: library.id,
      name: library.name,
    });

    // Process videos sequentially (already in queue)
    const allFiles = [...mainFiles, ...extraFiles];
    const types = [
      ...mainFiles.map(() => VideoType.MAIN),
      ...extraFiles.map(() => VideoType.EXTRA),
    ];

    for (let i = 0; i < allFiles.length; i++) {
      await this.ensureVideoAndProcess(library, movie, allFiles[i], types[i], !!movieMetadata);
    }

    // Update movie in DB
    await this.movieRepository.update(movie.id, movie);
    // Without metadata, the images the user has in the folder are still used
    if (!movieMetadata) await syncContentImages('movie', movie.id);

    // Link to the collection AFTER the updates above: they save the whole movie as it was read
    // (without collection), and used to overwrite this link, leaving the movies of every collection
    // folder as standalone movies
    if (collection) {
      await this.collectionRepo.addMovie(collection.id, movie.id).catch((e) => logger.warn(e));
    }

    // Mutate content on clients
    this.notificationService.mutateMovie(movie);
  }

  /**
   * Handles the creation, identification (hash), and updating of videos.
   */
  private async ensureVideoAndProcess(
    library: Library,
    movie: Movie,
    filePath: string,
    type: VideoType,
    hasMetadata: boolean,
  ) {
    try {
      let video: Video | null = null;
      if (filePath in library.analyzedFiles) {
        const videoId = library.analyzedFiles[filePath];
        video = await this.videoRepo.findById(videoId);
      }

      if (video) {
        // The video exists. Check if it has been moved.
        if (video.fileSrc !== filePath) {
          logger.info({ oldPath: video.fileSrc, newPath: filePath }, 'Video moved, updating path');
          video.fileSrc = filePath;
          await this.videoRepo.update(video.id, { fileSrc: filePath });
        }
        await this.linkToMovie(video, movie.id, type);
      } else {
        // New Video
        if (type === VideoType.MAIN) {
          video = await this.videoRepo.addAsMovie(movie.id, {
            fileSrc: filePath,
          });
        } else {
          video = await this.videoRepo.addAsMovieExtra(movie.id, {
            fileSrc: filePath,
          });
        }
      }

      if (!video) {
        logger.error({ filePath, movieId: movie.id }, 'Failed to create/retrieve video');
        return;
      }

      // Register in the library as analyzed (Cache path -> ID)
      await this.registerAnalyzedVideo(library, filePath, video.id);

      // Technical Analysis (FFmpeg) - Only if data is missing
      await this.ensureMediaInfo(video, filePath);

      // E. External Metadata (Usually only for Main features, or if extras are supported)
      await this.updateVideoMetadata(video, movie, hasMetadata, type);

      // Update video in DB
      await this.videoRepo.update(video.id, video);
    } catch (error) {
      logger.error({ error, filePath, movieId: movie.id }, 'Error processing video file');
    }
  }

  /** A video is a version of the movie or one of its extras, never both */
  private async linkToMovie(video: Video, movieId: string, type: VideoType): Promise<void> {
    const links =
      type === VideoType.MAIN ? { movieId, extraId: null } : { movieId: null, extraId: movieId };
    const current = video as unknown as typeof links;
    if (current.movieId === links.movieId && (current.extraId ?? null) === links.extraId) return;

    Object.assign(video, links);
    await this.videoRepo.update(video.id, links as unknown as Partial<Video>);
  }

  private async registerAnalyzedVideo(
    library: Library,
    filePath: string,
    videoId: string,
  ): Promise<void> {
    library.analyzedFiles = {
      ...library.analyzedFiles,
      [filePath]: videoId,
    };

    await this.librariesRepo.addAnalyzedFile(library.id, filePath, videoId);
  }

  private async ensureRuntime(video: Video, filePath: string): Promise<void> {
    logger.info(
      { videoId: video.id, filePath, runtime: video.runtime },
      'Ensuring runtime for video',
    );
    if (video.runtime && video.runtime > 0) return;

    try {
      video.runtime = await getOnlyRuntime(filePath);
      await this.videoRepo.update(video.id, { runtime: video.runtime });
    } catch (_e) {
      logger.warn({ filePath }, 'Failed to extract runtime');
    }
  }

  private async ensureMediaInfo(video: Video, filePath: string): Promise<void> {
    if (video.audioTracks && video.audioTracks.length > 0) return;

    logger.info({ videoId: video.id, filePath }, 'Extracting media info for video');

    try {
      const mediaInfo = await getMediaInfo(filePath);
      if (!mediaInfo) {
        logger.warn({ filePath }, 'getMediaInfo returned no data, falling back to runtime only');
        await this.ensureRuntime(video, filePath);
        return;
      }
      video.mediaInfo = mediaInfo.mediaInfo;
      video.videoTracks = mediaInfo.videoTracks;
      video.subtitleTracks = mediaInfo.subtitleTracks;
      video.audioTracks = mediaInfo.audioTracks;
      video.chapters = mediaInfo.chapters;
      video.runtime = mediaInfo.duration;
      await this.videoRepo.update(video.id, video);
    } catch (_e) {
      logger.warn({ filePath }, 'Failed to extract media info, falling back to runtime only');
      await this.ensureRuntime(video, filePath);
    }
  }

  private async updateVideoMetadata(
    video: Video,
    movie: Movie,
    hasMetadata: boolean,
    type: VideoType,
  ): Promise<void> {
    if (hasMetadata && type === VideoType.MAIN) {
      try {
        await this.metadataProvider.updateVideoMetadataForMovie(video, movie);
      } catch (error) {
        logger.warn(
          { error, videoId: video.id, movieId: movie.id },
          'Failed to update video metadata',
        );
      }
      return;
    }

    if (!video.imgSrc) {
      video.imgSrc = 'resources/img/Default_video_thumbnail.jpg';
      await this.videoRepo.update(video.id, { imgSrc: video.imgSrc });
    }
  }

  //#region HELPERS

  /**
   * Gets existing movie or creates a new one
   * @param library Library to add movie to
   * @param folderPath Path to folder
   * @returns Movie or null
   */
  private async getOrCreateMovie(library: Library, folderPath: string): Promise<Movie | null> {
    // Check for library cache
    if (folderPath in library.analyzedFolders) {
      const cachedId = library.analyzedFolders[folderPath];
      if (cachedId) return await this.movieRepository.findById(cachedId);
    }

    // Create new movie
    const movie = await this.movieRepository.create({
      libraryId: library.id,
      folder: folderPath,
    });

    if (movie) {
      library.analyzedFolders = {
        ...library.analyzedFolders,
        [folderPath]: movie.id,
      };

      await this.librariesRepo.addAnalyzedFolder(library.id, folderPath, movie.id);
    }
    return movie;
  }

  private async getMovieMetadata(id: number, lang: string): Promise<MovieResponse | null> {
    try {
      return await this.metadataProvider.getMovie(id, lang);
    } catch (_e) {
      logger.warn({ id }, 'TMDB request failed');
      return null;
    }
  }

  /** Searches TMDB for the movie of these files, by title, year and duration */
  private async identifyMovie(
    folderName: string,
    mainFiles: string[],
    lang: string,
  ): Promise<MovieResponse | null> {
    const [name, folderYear] = extractNameAndYear(folderName);
    // With several files none of their names or durations is the one of the movie
    const file = mainFiles.length === 1 ? mainFiles[0] : undefined;
    const [fileName, fileYear] = file ? extractNameAndYear(getFileName(file)) : ['', '1'];
    // extractNameAndYear answers '1' when there is no year
    const year = [folderYear, fileYear].find((value) => value !== '1');

    try {
      const runtime = file ? await getOnlyRuntime(file) : 0;
      return await findMovie(
        this.metadataProvider,
        { names: [...new Set([name, fileName].filter(Boolean))], year, runtime },
        lang,
      );
    } catch (error) {
      logger.warn({ error, name, year }, 'TMDB Search failed');
      return null;
    }
  }

  /**
   * Check if the given path is an extras folder
   * @param path Path to check
   * @returns true or false
   */
  private isExtrasFolder(path: string): boolean {
    const name = getFileName(path).toLowerCase();
    return name === 'extras' || name === 'extra' || name === 'specials' || name === 'trailers';
  }

  /**
   * Updates the library in the database
   * @param library The library to update
   * @param movie The movie id to track updates
   */
  async updateLibraryHelper(library: Library, movie?: Movie) {
    // Wrap in queue
    await this.writeQueue.enqueue(async () => {
      try {
        await this.librariesRepo.update(library.id, library);
      } catch (error) {
        logger.error(
          {
            libraryId: library.id,
            movieId: movie?.id,
            error: error instanceof Error ? error.message : String(error),
          },
          'Failed to update library in database',
        );
      }
    });
  }

  //#endregion
}
