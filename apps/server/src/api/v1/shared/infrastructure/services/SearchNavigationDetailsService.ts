import {
  type DetailsData,
  type LibrarySearchItem,
  type LibraryType,
  LibraryTypes,
} from '@seerial/domain';
import { In } from 'typeorm';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import {
  findImagesInFolder,
  resolveCollectionImages,
} from '@/api/v1/libraries/application/services/LibraryManager';
import type { LibrariesRepositoryImpl } from '@/api/v1/libraries/infrastructure/persistence/repositories/LibrariesRepositoryImpl';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import type { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';

type DetailsProvider = Pick<
  LibrariesRepositoryImpl,
  'generateItemDetails' | 'calculateYearsForCollection'
>;

type NavigationData = Partial<
  Pick<
    LibrarySearchItem['navigation'],
    'details' | 'collectionId' | 'numberOfItems' | 'collageImages' | 'currentSeasonNumber'
  >
>;

function idsOf(items: LibrarySearchItem[], type: LibrarySearchItem['navigation']['detailsType']) {
  return Array.from(
    new Set(
      items
        .filter((item) => item.navigation.detailsType === type && item.navigation.detailsId)
        .map((item) => item.navigation.detailsId),
    ),
  );
}

/** Season the user is watching: the highest one with a watched episode, else the first one. */
function resolveCurrentSeason(series: SeriesModel, userId: string): SeasonModel | undefined {
  const seasons = [...(series.seasons ?? [])].sort((a, b) => a.seasonNumber - b.seasonNumber);
  const watched = seasons.filter((season) =>
    season.episodes?.some((episode) =>
      episode.watchLists?.some((watchList) => watchList.userId === userId && watchList.watched),
    ),
  );

  return watched.at(-1) ?? seasons[0];
}

/**
 * Adds to the search results the data the details pages receive when they are opened from the
 * library grid (details header, collection, current season…). Without it a details page opened
 * from the search shows only part of its content.
 */
export class SearchNavigationDetailsService {
  constructor(private readonly detailsProvider: DetailsProvider) {}

  public async attach(items: LibrarySearchItem[], userId: string): Promise<LibrarySearchItem[]> {
    if (items.length === 0) return items;

    const [movies, series, albums, collections] = await Promise.all([
      this.loadMovies(idsOf(items, 'movie'), userId),
      this.loadSeries(idsOf(items, 'series')),
      this.loadAlbums(idsOf(items, 'album')),
      this.loadCollections(idsOf(items, 'collection')),
    ]);

    return Promise.all(
      items.map(async (item) => {
        const { detailsType, detailsId } = item.navigation;
        let data: NavigationData | undefined;

        try {
          if (detailsType === 'movie') data = movies.get(detailsId);
          else if (detailsType === 'album') data = albums.get(detailsId);
          else if (detailsType === 'series')
            data = await this.seriesData(series.get(detailsId), item, userId);
          else if (detailsType === 'collection') {
            data = await this.collectionData(collections.get(detailsId), item);
          }
        } catch {
          // Missing extra data only makes the details page load it by itself
          data = undefined;
        }

        return data ? { ...item, navigation: { ...item.navigation, ...data } } : item;
      }),
    );
  }

  private async loadMovies(ids: string[], userId: string): Promise<Map<string, NavigationData>> {
    if (ids.length === 0) return new Map();

    const movies = await DatabaseManager.getRepository(MovieModel).find({
      where: { id: In(ids) },
      relations: ['watchLists'],
    });

    const entries = await Promise.all(
      movies.map(async (movie) => {
        const details = await this.detailsProvider.generateItemDetails(movie, 'movie', userId);
        const localImages = await findImagesInFolder(movie.folder);

        return [
          movie.id,
          {
            details: details
              ? {
                  ...details,
                  coverSrc: localImages.posterPath ?? movie.coverSrc,
                  backgroundSrc: localImages.backgroundPath ?? movie.backgroundSrc,
                }
              : undefined,
            collectionId: movie.collectionId ?? undefined,
          },
        ] as const;
      }),
    );

    return new Map(entries);
  }

  private async loadSeries(ids: string[]): Promise<Map<string, SeriesModel>> {
    if (ids.length === 0) return new Map();

    const series = await DatabaseManager.getRepository(SeriesModel).find({
      where: { id: In(ids) },
      relations: [
        'library',
        'watchLists',
        'seasons',
        'seasons.episodes',
        'seasons.episodes.watchLists',
      ],
      relationLoadStrategy: 'query',
    });

    return new Map(series.map((show) => [show.id, show]));
  }

  private async seriesData(
    series: SeriesModel | undefined,
    item: LibrarySearchItem,
    userId: string,
  ): Promise<NavigationData | undefined> {
    if (!series) return undefined;

    // An episode opens on its own season; a series on the one the user is watching
    const requestedSeasonNumber = item.navigation.currentSeasonNumber;
    const season =
      (requestedSeasonNumber !== undefined
        ? series.seasons?.find((candidate) => candidate.seasonNumber === requestedSeasonNumber)
        : undefined) ?? resolveCurrentSeason(series, userId);

    const details = await this.detailsProvider.generateItemDetails(
      series,
      'series',
      userId,
      season ? { name: season.name, backgroundSrc: season.backgroundSrc } : undefined,
      series.library?.language,
    );
    const localImages = await findImagesInFolder(series.folder);

    return {
      details: details
        ? { ...details, coverSrc: localImages.posterPath ?? series.coverSrc }
        : undefined,
      collectionId: series.collectionId ?? undefined,
      currentSeasonNumber: season?.seasonNumber ?? requestedSeasonNumber,
      numberOfItems: season?.episodes?.length ?? 0,
    };
  }

  private async loadAlbums(ids: string[]): Promise<Map<string, NavigationData>> {
    if (ids.length === 0) return new Map();

    const albums = await DatabaseManager.getRepository(AlbumModel).find({ where: { id: In(ids) } });

    const entries = await Promise.all(
      albums.map(
        async (album) =>
          [
            album.id,
            {
              details:
                (await this.detailsProvider.generateItemDetails(album, 'album')) ?? undefined,
              collectionId: album.collectionId ?? undefined,
            },
          ] as const,
      ),
    );

    return new Map(entries);
  }

  private async loadCollections(ids: string[]): Promise<Map<string, CollectionModel>> {
    if (ids.length === 0) return new Map();

    const collections = await DatabaseManager.getRepository(CollectionModel).find({
      where: { id: In(ids) },
      relations: ['movies', 'series', 'series.seasons', 'albums'],
      relationLoadStrategy: 'query',
    });

    return new Map(collections.map((collection) => [collection.id, collection]));
  }

  private async collectionData(
    collection: CollectionModel | undefined,
    item: LibrarySearchItem,
  ): Promise<NavigationData | undefined> {
    if (!collection) return undefined;

    const libraryType = (item.libraryType ?? LibraryTypes.MOVIES) as LibraryType;
    const images = await resolveCollectionImages(collection, libraryType);
    const details: DetailsData = {
      title: collection.title,
      genres: '',
      year: this.detailsProvider.calculateYearsForCollection(collection),
      description: collection.description || '',
      subtitle: undefined,
      coverSrc: images.poster ?? '',
      backgroundSrc: images.background ?? '',
    };

    return {
      details,
      collectionId: collection.id,
      collageImages: images.images.length > 0 ? images.images : undefined,
    };
  }
}
