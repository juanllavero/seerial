import { yearFromTagDate } from '@/utils/tagYear';
import type {
  AlbumFacts,
  AlbumQuery,
  AlbumTexts,
  MusicMetadataPort,
} from '../../application/ports/MusicMetadataPort';
import {
  artistNames,
  compareReleases,
  isSameArtist,
  sameTitle,
  searchTitle,
} from '../../application/services/albumMatching';

const DEEZER_URL = 'https://api.deezer.com';
const MUSICBRAINZ_URL = 'https://musicbrainz.org/ws/2';
const WIKIDATA_URL = 'https://www.wikidata.org/w/api.php';
/** MusicBrainz and Wikimedia ask clients to identify themselves */
const USER_AGENT = 'SeerialMusic/0.2';
const REQUEST_TIMEOUT_MS = 10_000;
/** MusicBrainz allows one request per second */
const MUSICBRAINZ_INTERVAL_MS = 1100;
/** The search of MusicBrainz often answers "busy": it is asked again after a while */
const BUSY_RETRIES = 6;
const BUSY_WAIT_MS = 1500;
/** Releases with the same title and artist whose date is asked for */
const MAX_CANDIDATES = 4;
/** With more songs than these, a release is an album rather than a single */
const SINGLE_MAX_TRACKS = 3;

interface DeezerSearchAlbum {
  id: number;
  title: string;
  nb_tracks?: number;
  artist?: { name: string };
}

interface DeezerAlbum extends DeezerSearchAlbum {
  release_date?: string;
  cover_xl?: string;
  genres?: { data?: { name: string }[] };
  artist?: { name: string; picture_xl?: string };
  error?: unknown;
}

interface ArtistCredit {
  name: string;
  artist: { id: string; name: string; aliases?: { name: string }[] };
}

interface ReleaseGroup {
  id: string;
  title: string;
  'primary-type'?: string;
  'first-release-date'?: string;
  'artist-credit'?: ArtistCredit[];
}

interface Relations {
  relations?: { type: string; url?: { resource: string } }[];
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson<T>(url: string): Promise<T> {
  const request = () =>
    fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

  let response = await request();
  for (let retry = 1; retry <= BUSY_RETRIES && [429, 503].includes(response.status); retry++) {
    await wait(BUSY_WAIT_MS * Math.min(retry, 3));
    response = await request();
  }
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return (await response.json()) as T;
}

/** Quotes and backslashes would end the phrase of the search */
const phrase = (value: string) => `"${value.replace(/["\\]/g, ' ')}"`;

/** Pictures of artists without one come as the address of an empty hash */
const artistPicture = (url: string | undefined) => (url && !url.includes('/artist//') ? url : '');

export class OnlineMusicMetadataAdapter implements MusicMetadataPort {
  private musicBrainzQueue: Promise<unknown> = Promise.resolve();

  async findAlbumFacts(query: AlbumQuery): Promise<AlbumFacts | null> {
    const { matches, artistName } = await this.searchDeezer(query);
    if (matches.length === 0) return null;

    // The search does not give dates nor genres: they come with each album
    const albums = await Promise.all(
      matches.slice(0, MAX_CANDIDATES).map(async (match) => {
        const album = await this.deezer<DeezerAlbum>(`/album/${match.id}`);
        return {
          album,
          year: yearFromTagDate(album.release_date),
          trackCount: album.nb_tracks ?? 0,
          releaseDate: album.release_date ?? '',
        };
      }),
    );
    albums.sort(compareReleases(query.year, query.trackCount));
    const { album, year } = albums[0];

    return {
      year,
      genres: album.genres?.data?.map((genre) => genre.name) ?? [],
      coverUrl: album.cover_xl ?? '',
      artistName,
      artistImageUrl: artistPicture(album.artist?.picture_xl),
    };
  }

  async findAlbumTexts(query: AlbumQuery, language: string): Promise<AlbumTexts | null> {
    const title = searchTitle(query.title);

    for (const artist of artistNames(query.artists)) {
      const search = encodeURIComponent(
        `releasegroup:${phrase(title)} AND artist:${phrase(artist)}`,
      );
      const result = await this.musicBrainz<{ 'release-groups'?: ReleaseGroup[] }>(
        `/release-group?query=${search}&limit=10&fmt=json`,
      );
      const matches = (result['release-groups'] ?? []).filter(
        (group) => sameTitle(group.title, query.title) && this.creditOf(group, query.artists),
      );
      const type = query.trackCount > SINGLE_MAX_TRACKS ? 'Album' : 'Single';
      const miss = (match: ReleaseGroup) =>
        (query.year && yearFromTagDate(match['first-release-date']) !== query.year ? 2 : 0) +
        (match['primary-type'] === type ? 0 : 1);
      const group = matches.sort((first, second) => miss(first) - miss(second))[0];
      const credit = group && this.creditOf(group, query.artists);
      if (!group || !credit) continue;

      return {
        year: yearFromTagDate(group['first-release-date']),
        description: await this.wikipediaIntro(`/release-group/${group.id}`, language),
        artistName: artist,
        artistDescription: await this.wikipediaIntro(`/artist/${credit.artist.id}`, language),
      };
    }

    return null;
  }

  /**
   * Albums of Deezer with the title of the query by one of its artists, and which artist of the
   * library that is
   */
  private async searchDeezer(
    query: AlbumQuery,
  ): Promise<{ matches: DeezerSearchAlbum[]; artistName: string }> {
    const title = searchTitle(query.title);

    for (const artist of artistNames(query.artists)) {
      const names = [artist];
      const romanized = await this.romanizedName(artist);
      if (romanized) names.push(romanized);

      for (const name of names) {
        const exact = `artist:${phrase(name)} album:${phrase(title)}`;
        // The exact search misses titles written slightly differently
        for (const search of [exact, `${name} ${title}`]) {
          const result = await this.deezer<{ data?: DeezerSearchAlbum[] }>(
            `/search/album?q=${encodeURIComponent(search)}&limit=15`,
          );
          const matches = (result.data ?? []).filter(
            (album) =>
              sameTitle(album.title, query.title) && isSameArtist(album.artist?.name ?? '', names),
          );
          if (matches.length > 0) return { matches, artistName: artist };
        }
      }
    }

    return { matches: [], artistName: '' };
  }

  /**
   * Deezer writes in latin letters the artists that the files name in another script (Japanese,
   * Korean…): the name of the first artist it finds for them
   */
  private async romanizedName(artist: string): Promise<string | undefined> {
    if (!/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(artist)) return;

    const result = await this.deezer<{ data?: { name: string }[] }>(
      `/search/artist?q=${encodeURIComponent(artist)}&limit=1`,
    );
    return result.data?.[0]?.name;
  }

  private creditOf(group: ReleaseGroup, artists: string[]): ArtistCredit | undefined {
    return group['artist-credit']?.find((credit) =>
      [credit.name, credit.artist.name, ...(credit.artist.aliases ?? []).map((alias) => alias.name)]
        .filter(Boolean)
        .some((name) => isSameArtist(name, artists)),
    );
  }

  /** Deezer reports its errors (the request quota among them) inside a correct response */
  private async deezer<T>(path: string): Promise<T> {
    const body = await getJson<T & { error?: unknown }>(`${DEEZER_URL}${path}`);
    if (body.error) throw new Error(`Deezer error: ${JSON.stringify(body.error)}`);
    return body;
  }

  private musicBrainz<T>(path: string): Promise<T> {
    const request = this.musicBrainzQueue.then(() => getJson<T>(`${MUSICBRAINZ_URL}${path}`));
    // The next one waits for this one, failed or not, and then for the interval
    this.musicBrainzQueue = request
      .catch(() => undefined)
      .then(() => wait(MUSICBRAINZ_INTERVAL_MS));
    return request;
  }

  /**
   * Introduction of the Wikipedia article of a MusicBrainz entity, which is linked through its
   * Wikidata item. Empty when there is no article.
   */
  private async wikipediaIntro(entity: string, language: string): Promise<string> {
    const { relations = [] } = await this.musicBrainz<Relations>(`${entity}?inc=url-rels&fmt=json`);
    const item = relations
      .find((relation) => relation.type === 'wikidata')
      ?.url?.resource.match(/Q\d+$/)?.[0];
    if (!item) return '';

    const data = await getJson<{
      entities?: Record<string, { sitelinks?: Record<string, { title: string }> }>;
    }>(`${WIKIDATA_URL}?action=wbgetentities&ids=${item}&props=sitelinks&format=json`);
    const links = data.entities?.[item]?.sitelinks ?? {};

    const wiki = [language, 'en'].find((code) => links[`${code}wiki`]);
    if (!wiki) return '';

    const page = await getJson<{ query?: { pages?: { extract?: string }[] } }>(
      `https://${wiki}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1` +
        `&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(links[`${wiki}wiki`].title)}`,
    );
    const text = page.query?.pages?.[0]?.extract?.trim();

    // Wikipedia texts are free to reuse saying where they come from
    return text ? `${text}\n\n(Wikipedia)` : '';
  }
}
