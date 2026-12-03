import type { LibrarySearchItem, LibraryType } from '@seerial/domain';
import type { EntityTarget, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { ArtistModel } from '@/api/v1/artists/infrastructure/persistence/models/ArtistModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { EpisodeModel } from '@/api/v1/episodes/infrastructure/persistence/models/EpisodeModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { foldSearchText, SEARCH_FOLD_SQL_FUNCTION } from '@/utils/searchText';

const DEFAULT_LIMIT_PER_TYPE = 12;
const MAX_LIMIT_PER_TYPE = 30;

function getSafeLimit(limit?: number): number {
  if (typeof limit !== 'number' || Number.isNaN(limit) || limit <= 0) {
    return DEFAULT_LIMIT_PER_TYPE;
  }

  return Math.min(Math.floor(limit), MAX_LIMIT_PER_TYPE);
}

const LIKE_ESCAPE = '\\';

/** Escapes LIKE wildcards so user input such as "100%" or "a_b" is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

interface SearchTerms {
  /** Whole folded query, used to rank exact / prefix matches first. */
  phrase: string;
  /** Folded words; every one of them must appear in the title. */
  words: string[];
}

function toSearchTerms(query: string): SearchTerms {
  const phrase = foldSearchText(query);
  return { phrase, words: Array.from(new Set(phrase.split(' ').filter(Boolean))) };
}

/** Keeps the order of `ids` (relevance order) when mapping the loaded entities. */
function orderByIds<T extends { id: string }>(ids: string[], entities: T[]): T[] {
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  return ids.map((id) => byId.get(id)).filter((entity): entity is T => !!entity);
}

function uniqueArtistNames(values: string[]): string {
  return Array.from(new Set(values.filter(Boolean))).join(', ');
}

type ArtistSearchItem = Extract<LibrarySearchItem, { type: 'artist' }>;

export class LocalLibrarySearchService {
  public async search(query: string, limitPerType?: number): Promise<LibrarySearchItem[]> {
    const terms = toSearchTerms(query);

    if (terms.words.length === 0) {
      return [];
    }

    const limit = getSafeLimit(limitPerType);

    const [collections, movies, series, albums, artists, episodes, songs] = await Promise.all([
      this.searchCollections(terms, limit),
      this.searchMovies(terms, limit),
      this.searchSeries(terms, limit),
      this.searchAlbums(terms, limit),
      this.searchArtists(terms, limit),
      this.searchEpisodes(terms, limit),
      this.searchSongs(terms, limit),
    ]);

    return [...collections, ...movies, ...series, ...albums, ...artists, ...episodes, ...songs];
  }

  /**
   * Returns the ids of the entities whose `column` contains every search word (accent and case
   * insensitive), best matches first: exact title, title prefix, word prefix, then shorter titles.
   * Runs without relation joins so LIMIT applies to entities, not to joined rows.
   */
  private async findRankedIds<T extends ObjectLiteral>(
    entity: EntityTarget<T>,
    alias: string,
    column: string,
    terms: SearchTerms,
    limit: number,
    restrict?: (qb: SelectQueryBuilder<T>) => SelectQueryBuilder<T>,
  ): Promise<string[]> {
    const folded = `${SEARCH_FOLD_SQL_FUNCTION}(${alias}.${column})`;
    const escapedPhrase = escapeLike(terms.phrase);

    let qb = DatabaseManager.getRepository(entity)
      .createQueryBuilder(alias)
      .select(`${alias}.id`, 'id')
      .addSelect(
        `CASE WHEN ${folded} = :searchExact THEN 0 WHEN ${folded} LIKE :searchPrefix ESCAPE '${LIKE_ESCAPE}' THEN 1 WHEN ${folded} LIKE :searchWordPrefix ESCAPE '${LIKE_ESCAPE}' THEN 2 ELSE 3 END`,
        'search_rank',
      )
      .setParameters({
        searchExact: terms.phrase,
        searchPrefix: `${escapedPhrase}%`,
        searchWordPrefix: `% ${escapedPhrase}%`,
      });

    terms.words.forEach((word, index) => {
      qb = qb.andWhere(`${folded} LIKE :searchWord${index} ESCAPE '${LIKE_ESCAPE}'`, {
        [`searchWord${index}`]: `%${escapeLike(word)}%`,
      });
    });

    if (restrict) qb = restrict(qb);

    const rows = await qb
      .orderBy('search_rank', 'ASC')
      .addOrderBy(`LENGTH(${alias}.${column})`, 'ASC')
      .addOrderBy(folded, 'ASC')
      .limit(limit)
      .getRawMany<{ id: string }>();

    return rows.map((row) => row.id);
  }

  private async searchCollections(terms: SearchTerms, limit: number): Promise<LibrarySearchItem[]> {
    const ids = await this.findRankedIds(CollectionModel, 'collection', 'title', terms, limit);
    if (ids.length === 0) return [];

    const collectionEntities = orderByIds(
      ids,
      await DatabaseManager.getRepository(CollectionModel)
        .createQueryBuilder('collection')
        .leftJoinAndSelect('collection.libraryCollections', 'libraryCollection')
        .leftJoinAndSelect('libraryCollection.library', 'library')
        .where('collection.id IN (:...ids)', { ids })
        .getMany(),
    );

    const results = collectionEntities
      .map((collection) => {
        const firstLibraryType =
          (collection.libraryCollections?.[0]?.library?.type as LibraryType | undefined) ??
          undefined;

        return {
          id: collection.id,
          type: 'collection' as const,
          title: collection.title,
          subtitle: collection.description ?? '',
          imageSrc: collection.posterSrc || collection.musicPosterSrc || undefined,
          libraryType: firstLibraryType,
          navigation: {
            detailsType: 'collection' as const,
            detailsId: collection.id,
          },
        };
      })
      .filter((item) => !!item.navigation.detailsId);

    return results;
  }

  private async searchMovies(terms: SearchTerms, limit: number): Promise<LibrarySearchItem[]> {
    const ids = await this.findRankedIds(MovieModel, 'movie', 'name', terms, limit);
    if (ids.length === 0) return [];

    const movieEntities = orderByIds(
      ids,
      await DatabaseManager.getRepository(MovieModel)
        .createQueryBuilder('movie')
        .leftJoinAndSelect('movie.library', 'library')
        .where('movie.id IN (:...ids)', { ids })
        .getMany(),
    );

    const results = movieEntities.map((movie) => ({
      id: movie.id,
      type: 'movie' as const,
      title: movie.name,
      subtitle: movie.year || '',
      imageSrc: movie.coverSrc || undefined,
      libraryType: movie.library?.type,
      navigation: {
        detailsType: 'movie' as const,
        detailsId: movie.id,
      },
    }));

    return results;
  }

  private async searchSeries(terms: SearchTerms, limit: number): Promise<LibrarySearchItem[]> {
    const ids = await this.findRankedIds(SeriesModel, 'series', 'name', terms, limit);
    if (ids.length === 0) return [];

    const seriesEntities = orderByIds(
      ids,
      await DatabaseManager.getRepository(SeriesModel)
        .createQueryBuilder('series')
        .leftJoinAndSelect('series.library', 'library')
        .where('series.id IN (:...ids)', { ids })
        .getMany(),
    );

    const results = seriesEntities.map((show) => ({
      id: show.id,
      type: 'series' as const,
      title: show.name,
      subtitle: show.year || '',
      imageSrc: show.coverSrc || undefined,
      libraryType: show.library?.type,
      navigation: {
        detailsType: 'series' as const,
        detailsId: show.id,
      },
    }));

    return results;
  }

  private async searchAlbums(terms: SearchTerms, limit: number): Promise<LibrarySearchItem[]> {
    const ids = await this.findRankedIds(AlbumModel, 'album', 'title', terms, limit);
    if (ids.length === 0) return [];

    const albumEntities = orderByIds(
      ids,
      await DatabaseManager.getRepository(AlbumModel)
        .createQueryBuilder('album')
        .leftJoinAndSelect('album.library', 'library')
        .leftJoinAndSelect('album.albumArtists', 'albumArtist')
        .leftJoinAndSelect('albumArtist.artist', 'artist')
        .where('album.id IN (:...ids)', { ids })
        .getMany(),
    );

    const results = albumEntities.map((album) => {
      const subtitle = uniqueArtistNames(
        (album.albumArtists ?? []).map((albumArtist) => albumArtist.artist?.name ?? ''),
      );

      return {
        id: album.id,
        type: 'album' as const,
        title: album.title,
        subtitle,
        imageSrc: album.coverSrc || undefined,
        libraryType: album.library?.type,
        navigation: {
          detailsType: 'album' as const,
          detailsId: album.id,
        },
      };
    });

    return results;
  }

  private async searchArtists(terms: SearchTerms, limit: number): Promise<LibrarySearchItem[]> {
    const ids = await this.findRankedIds(ArtistModel, 'artist', 'name', terms, limit, (qb) =>
      qb.innerJoin('artist.albumArtists', 'albumArtist').distinct(true),
    );
    if (ids.length === 0) return [];

    const artistEntities = orderByIds(
      ids,
      await DatabaseManager.getRepository(ArtistModel)
        .createQueryBuilder('artist')
        .leftJoinAndSelect('artist.albumArtists', 'albumArtist')
        .leftJoinAndSelect('albumArtist.album', 'album')
        .leftJoinAndSelect('album.library', 'library')
        .where('artist.id IN (:...ids)', { ids })
        .getMany(),
    );

    const results = artistEntities
      .map((artist) => {
        const firstAlbum = artist.albumArtists?.[0]?.album;

        if (!firstAlbum?.id) {
          return null;
        }

        return {
          id: artist.id,
          type: 'artist' as const,
          title: artist.name,
          subtitle: firstAlbum.title,
          imageSrc: firstAlbum.coverSrc || undefined,
          libraryType: firstAlbum.library?.type,
          navigation: {
            detailsType: 'album' as const,
            detailsId: firstAlbum.id,
          },
        };
      })
      .filter((item): item is ArtistSearchItem => item !== null);

    return results;
  }

  private async searchEpisodes(terms: SearchTerms, limit: number): Promise<LibrarySearchItem[]> {
    const ids = await this.findRankedIds(EpisodeModel, 'episode', 'name', terms, limit, (qb) =>
      qb.innerJoin('episode.season', 'season').innerJoin('season.series', 'series'),
    );
    if (ids.length === 0) return [];

    const episodeEntities = orderByIds(
      ids,
      await DatabaseManager.getRepository(EpisodeModel)
        .createQueryBuilder('episode')
        .innerJoinAndSelect('episode.season', 'season')
        .innerJoinAndSelect('season.series', 'series')
        .innerJoinAndSelect('series.library', 'library')
        .where('episode.id IN (:...ids)', { ids })
        .getMany(),
    );

    const results = episodeEntities.map((episode) => ({
      id: episode.id,
      type: 'episode' as const,
      title: episode.name,
      subtitle: `${episode.season?.series?.name ?? ''} S${episode.seasonNumber}E${episode.episodeNumber}`,
      imageSrc: episode.season?.series?.coverSrc || undefined,
      libraryType: episode.season?.series?.library?.type,
      navigation: {
        detailsType: 'series' as const,
        detailsId: episode.season?.series?.id ?? '',
        focusItemId: episode.id,
        currentSeasonNumber: episode.seasonNumber,
      },
    }));

    return results.filter((item) => item.navigation.detailsId);
  }

  private async searchSongs(terms: SearchTerms, limit: number): Promise<LibrarySearchItem[]> {
    const ids = await this.findRankedIds(SongModel, 'song', 'title', terms, limit, (qb) =>
      qb.innerJoin('song.album', 'album'),
    );
    if (ids.length === 0) return [];

    const songEntities = orderByIds(
      ids,
      await DatabaseManager.getRepository(SongModel)
        .createQueryBuilder('song')
        .innerJoinAndSelect('song.album', 'album')
        .innerJoinAndSelect('album.library', 'library')
        .leftJoinAndSelect('album.albumArtists', 'albumArtist')
        .leftJoinAndSelect('albumArtist.artist', 'artist')
        .where('song.id IN (:...ids)', { ids })
        .getMany(),
    );

    const results = songEntities.map((song) => ({
      id: song.id,
      type: 'song' as const,
      title: song.title,
      subtitle: `${song.album?.title ?? ''} · ${uniqueArtistNames((song.album?.albumArtists ?? []).map((albumArtist) => albumArtist.artist?.name ?? ''))}`,
      imageSrc: song.album?.coverSrc || undefined,
      libraryType: song.album?.library?.type,
      navigation: {
        detailsType: 'album' as const,
        detailsId: song.album?.id ?? '',
        focusItemId: song.id,
      },
    }));

    return results.filter((item) => item.navigation.detailsId);
  }
}
