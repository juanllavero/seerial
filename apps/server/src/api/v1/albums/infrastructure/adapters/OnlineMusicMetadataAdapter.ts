import { yearFromTagDate } from '@/utils/tagYear';
import type {
  AlbumFacts,
  AlbumQuery,
  AlbumTexts,
  InternationalNames,
  InternationalNamesQuery,
  MusicMetadataPort,
} from '../../application/ports/MusicMetadataPort';
import { isOtherVersion } from '../../application/services/internationalNames';
import {
  artistNames,
  compareReleases,
  isSameArtist,
  sameTitle,
  searchTitle,
} from '../../application/services/albumMatching';

const DEEZER_URL = 'https://api.deezer.com';
const MUSICBRAINZ_URL = 'https://musicbrainz.org/ws/2';
/** Public key of TheAudioDB for free use (about 30 requests per minute) */
const AUDIODB_URL = 'https://www.theaudiodb.com/api/v1/json/123';
const AUDIODB_INTERVAL_MS = 2100;
const WIKIDATA_URL = 'https://www.wikidata.org/w/api.php';
/** MusicBrainz and Wikimedia ask clients to identify themselves */
const USER_AGENT = 'SeerialMusic/0.2';
const REQUEST_TIMEOUT_MS = 10_000;
/** MusicBrainz allows one request per second */
const MUSICBRAINZ_INTERVAL_MS = 1100;
/** The search of MusicBrainz often answers "busy": it is asked again after a while */
const BUSY_RETRIES = 6;
const BUSY_WAIT_MS = 1500;
const MAX_RETRY_WAIT_MS = 15_000;
/** Wikimedia answers 429 to bursts: its requests go one by one */
const WIKIMEDIA_INTERVAL_MS = 300;
/** Releases with the same title and artist whose date is asked for */
const MAX_CANDIDATES = 4;
/** Artists of the search that are compared with the songs of the library */
const MAX_ARTIST_CANDIDATES = 3;
/** Releases whose songs are compared with those of the library, for each search */
const MAX_RELEASES_COMPARED = 60;
/** Albums of an artist that are read at most, in pages of this size */
const MAX_ARTIST_ALBUMS = 500;
const ARTIST_ALBUMS_PAGE = 100;
/** Seconds that the same song may last differently between releases */
const DURATION_TOLERANCE = 4;
/** Share of the songs of the library that must be found in a release to accept it */
const MIN_MATCHED_SONGS = 0.6;
/** Deezer allows 50 requests every 5 seconds */
const DEEZER_INTERVAL_MS = 150;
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

interface DeezerTrack {
  title: string;
  duration: number;
  track_position?: number;
  disk_number?: number;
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
  'secondary-types'?: string[];
  'artist-credit'?: ArtistCredit[];
}

interface Relations {
  relations?: { type: string; url?: { resource: string } }[];
}

/**
 * Title without the edition at its end, in brackets or not: "Album (Deluxe Edition)" and
 * "Album XX Anniversary" are "Album"
 */
const withoutEdition = (title: string) =>
  title
    .replace(/\s*[([][^)\]]*[)\]]\s*$/, '')
    .replace(/\s+(?:[xvil]+|\d+(?:st|nd|rd|th)?)?\s*anniversary(?:\s+edition)?\s*$/i, '')
    .trim() || title;

/** What an article of a musician says about them, in the languages of the libraries */
const MUSICIAN =
  /singer|musician|band|rapper|composer|vocalist|group|duo|cantante|músic|banda|grupo|compositor|rapero|chanteu|musicien|groupe|sänger|musiker|歌手|バンド|ミュージシャン|가수/i;

const plain = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

const mentions = (text: string, names: string[]) =>
  names.some((name) => plain(text).includes(plain(name)));

/** "Title (song)", "Title (album)"… */
const withoutDisambiguation = (title: string) => title.replace(/\s*\([^)]*\)\s*$/, '');

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson<T>(url: string): Promise<T> {
  const request = () =>
    fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

  let response = await request();
  for (let retry = 1; retry <= BUSY_RETRIES && [429, 503].includes(response.status); retry++) {
    const asked = Number(response.headers.get('retry-after')) * 1000;
    await wait(Math.min(asked || BUSY_WAIT_MS * Math.min(retry, 3), MAX_RETRY_WAIT_MS));
    response = await request();
  }
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return (await response.json()) as T;
}

/** Quotes and backslashes would end the phrase of the search */
const phrase = (value: string) => `"${value.replace(/["\\]/g, ' ')}"`;

/** Pictures of artists without one come as the address of an empty hash */
const artistPicture = (url: string | undefined) => (url && !url.includes('/artist//') ? url : '');

/**
 * The songs of the library found in a release, by disc, position and duration. Null when too few
 * of them are there for it to be the same release.
 */
function matchTracks(
  local: InternationalNamesQuery['tracks'],
  remote: DeezerTrack[],
): { id: string; title: string }[] | null {
  const byPosition = new Map(
    remote.map((track) => [`${track.disk_number || 1}-${track.track_position}`, track]),
  );
  const matched = local.flatMap((track) => {
    const found = byPosition.get(`${track.discNumber || 1}-${track.trackNumber}`);
    // An instrumental or a cover lasts the same as the song: its title tells them apart
    const same =
      found &&
      Math.abs(found.duration - track.duration) <= DURATION_TOLERANCE &&
      !isOtherVersion(track.title, found.title);
    return same ? [{ id: track.id, title: found.title }] : [];
  });
  return matched.length >= Math.max(1, Math.ceil(local.length * MIN_MATCHED_SONGS))
    ? matched
    : null;
}

export class OnlineMusicMetadataAdapter implements MusicMetadataPort {
  private musicBrainzQueue: Promise<unknown> = Promise.resolve();
  private wikimediaQueue: Promise<unknown> = Promise.resolve();
  private audioDbQueue: Promise<unknown> = Promise.resolve();
  private deezerQueue: Promise<unknown> = Promise.resolve();
  private readonly answers = new Map<string, Promise<unknown>>();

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
    const type = query.trackCount > SINGLE_MAX_TRACKS ? 'Album' : 'Single';
    const names = artistNames(query.artists);
    const artist = names[0] ?? '';

    // Wikipedia answers in one request: MusicBrainz (slow, one request per second) is only asked
    // when it does not know the album. What is known of an artist is asked once for all its albums.
    let description = artist ? await this.searchAlbumArticle(query, artist, language) : '';
    let artistDescription = artist
      ? await this.once(`artist:${language}:${plain(artist)}`, () =>
          this.searchArtistArticle(artist, language),
        )
      : '';

    let found: { group: ReleaseGroup; credit: ArtistCredit; artist: string } | undefined;
    if (!description) {
      for (const name of names) {
        const group = await this.findReleaseGroup(query, name, type);
        const credit = group && this.creditOf(group, query.artists);
        if (group && credit) {
          found = { group, credit, artist: name };
          break;
        }
      }
      if (found) {
        description = await this.wikipediaIntro(`/release-group/${found.group.id}`, language);
        artistDescription ||= await this.wikipediaIntro(
          `/artist/${found.credit.artist.id}`,
          language,
        );
      }
    }

    description ||= await this.audioDbAlbum(query, language);
    artistDescription ||= artist
      ? await this.once(`audiodb-artist:${language}:${plain(artist)}`, () =>
          this.audioDbArtist(artist, language),
        )
      : '';

    if (!found && !description && !artistDescription) return null;
    return {
      year: found ? yearFromTagDate(found.group['first-release-date']) : '',
      description,
      artistName: found?.artist ?? artist,
      artistDescription,
    };
  }

  async findInternationalNames(query: InternationalNamesQuery): Promise<InternationalNames | null> {
    const localTracks = query.tracks.filter((track) => track.trackNumber > 0);
    if (localTracks.length === 0) return null;

    let compared = 0;
    for (const localName of artistNames(query.artists)) {
      const found = await this.once(`artist-search:${plain(localName)}`, () =>
        this.deezerPaced<{ data?: { id: number; name: string }[] }>(
          `/search/artist?q=${encodeURIComponent(localName)}&limit=${MAX_ARTIST_CANDIDATES}`,
        ),
      );

      for (const artist of found.data ?? []) {
        const albums = await this.once(`artist-albums:${artist.id}`, () =>
          this.deezerArtistAlbums(artist.id),
        );

        // The ones of its year first: the library may hold another edition, so the rest follow
        const all = albums;
        const ofYear = (album: { release_date?: string }) =>
          !!query.year && yearFromTagDate(album.release_date) === query.year;
        const ordered = [...all.filter(ofYear), ...all.filter((album) => !ofYear(album))];

        for (const album of ordered) {
          if (compared++ >= MAX_RELEASES_COMPARED) break;
          const tracks = await this.once(`album-tracks:${album.id}`, () =>
            this.deezerPaced<{ data?: DeezerTrack[] }>(`/album/${album.id}/tracks?limit=200`),
          );
          const matched = matchTracks(localTracks, tracks.data ?? []);
          if (matched) {
            return {
              albumTitle: album.title,
              artist: { localName, name: artist.name },
              tracks: matched,
            };
          }
        }
        if (compared >= MAX_RELEASES_COMPARED) return null;
      }
    }
    return null;
  }

  /** All the albums of an artist (Deezer gives them in pages of up to 100) */
  private async deezerArtistAlbums(
    artistId: number,
  ): Promise<{ id: number; title: string; release_date?: string }[]> {
    const albums: { id: number; title: string; release_date?: string }[] = [];
    for (let index = 0; index < MAX_ARTIST_ALBUMS; index += ARTIST_ALBUMS_PAGE) {
      const page = await this.deezerPaced<{
        data?: { id: number; title: string; release_date?: string }[];
      }>(`/artist/${artistId}/albums?limit=${ARTIST_ALBUMS_PAGE}&index=${index}`);
      albums.push(...(page.data ?? []));
      if ((page.data?.length ?? 0) < ARTIST_ALBUMS_PAGE) break;
    }
    return albums;
  }

  /** Deezer calls that go one after another, so that a whole library does not exceed its quota */
  private deezerPaced<T>(path: string): Promise<T> {
    const request = this.deezerQueue.then(() => this.deezer<T>(path));
    this.deezerQueue = request.catch(() => undefined).then(() => wait(DEEZER_INTERVAL_MS));
    return request;
  }

  /** The same question asked by the albums of an artist is answered once (a failure is not kept) */
  private once<T>(key: string, ask: () => Promise<T>): Promise<T> {
    let answer = this.answers.get(key) as Promise<T> | undefined;
    if (!answer) {
      answer = ask();
      this.answers.set(key, answer);
      answer.catch(() => this.answers.delete(key));
    }
    return answer;
  }

  /**
   * The release group of MusicBrainz of an album of the library: by title (as written, and without
   * the edition) and, when MusicBrainz writes it in another script (Deezer and the stores
   * romanize Japanese titles), by the only release of its year and kind.
   */
  private async findReleaseGroup(
    query: AlbumQuery,
    artist: string,
    type: string,
  ): Promise<ReleaseGroup | undefined> {
    const yearMiss = (group: ReleaseGroup) =>
      query.year && yearFromTagDate(group['first-release-date']) !== query.year ? 2 : 0;
    const miss = (group: ReleaseGroup) =>
      yearMiss(group) + (group['primary-type'] === type ? 0 : 1);

    const titles = [searchTitle(query.title), withoutEdition(searchTitle(query.title))];
    for (const title of [...new Set(titles)].filter(Boolean)) {
      const search = encodeURIComponent(
        `releasegroup:${phrase(title)} AND artist:${phrase(artist)}`,
      );
      const result = await this.musicBrainz<{ 'release-groups'?: ReleaseGroup[] }>(
        `/release-group?query=${search}&limit=10&fmt=json`,
      );
      const matches = (result['release-groups'] ?? []).filter(
        (group) =>
          (sameTitle(group.title, query.title) ||
            sameTitle(withoutEdition(group.title), withoutEdition(query.title))) &&
          this.creditOf(group, query.artists),
      );
      const best = matches.sort((first, second) => miss(first) - miss(second))[0];
      if (best) return best;
    }

    // Without a year there is nothing to tell the releases of the artist apart
    if (!query.year) return undefined;
    const search = encodeURIComponent(`artist:${phrase(artist)} AND primarytype:${type}`);
    const result = await this.once(`groups:${artist}:${type}`, () =>
      this.musicBrainz<{ 'release-groups'?: ReleaseGroup[] }>(
        `/release-group?query=${search}&limit=100&fmt=json`,
      ),
    );
    const sameYear = (result['release-groups'] ?? []).filter(
      (group) =>
        yearFromTagDate(group['first-release-date']) === query.year &&
        this.creditOf(group, query.artists),
    );
    // Studio releases first: compilations and soundtracks only when they are the one of the year
    const kinds = (group: ReleaseGroup) => group['secondary-types'] ?? [];
    const studio = sameYear.filter((group) => kinds(group).length === 0);
    const others = sameYear.filter((group) =>
      kinds(group).every((kind) => ['Compilation', 'Soundtrack'].includes(kind)),
    );
    const candidates = studio.length > 0 ? studio : others;
    return candidates.length === 1 ? candidates[0] : undefined;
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

  private audioDb<T>(path: string): Promise<T> {
    const request = this.audioDbQueue.then(() => getJson<T>(`${AUDIODB_URL}/${path}`));
    this.audioDbQueue = request.catch(() => undefined).then(() => wait(AUDIODB_INTERVAL_MS));
    return request;
  }

  /** TheAudioDB writes its texts in several languages: the one of the library, then English */
  private audioDbText(entry: Record<string, string | null>, field: string, language: string) {
    return (
      [language, 'en']
        .map((code) => entry[`${field}${code.toUpperCase()}`]?.trim())
        .find((text) => !!text) ?? ''
    );
  }

  private async audioDbAlbum(query: AlbumQuery, language: string): Promise<string> {
    const title = withoutEdition(searchTitle(query.title));
    for (const artist of artistNames(query.artists)) {
      const result = await this.audioDb<{ album?: Record<string, string | null>[] | null }>(
        `searchalbum.php?s=${encodeURIComponent(artist)}&a=${encodeURIComponent(title)}`,
      );
      const album = (result.album ?? []).find(
        (entry) =>
          sameTitle(withoutEdition(entry.strAlbum ?? ''), title) &&
          isSameArtist(entry.strArtist ?? '', [artist]) &&
          this.audioDbText(entry, 'strDescription', language),
      );
      if (album) return this.audioDbText(album, 'strDescription', language);
    }
    return '';
  }

  private async audioDbArtist(artist: string, language: string): Promise<string> {
    const result = await this.audioDb<{ artists?: Record<string, string | null>[] | null }>(
      `search.php?s=${encodeURIComponent(artist)}`,
    );
    // Its search also finds artists by their alternative names: the main name must be the one
    const found = (result.artists ?? []).find(
      (entry) =>
        isSameArtist(entry.strArtist ?? '', [artist]) &&
        this.audioDbText(entry, 'strBiography', language),
    );
    return found ? this.audioDbText(found, 'strBiography', language) : '';
  }

  private wikimedia<T>(url: string): Promise<T> {
    const request = this.wikimediaQueue.then(() => getJson<T>(url));
    this.wikimediaQueue = request.catch(() => undefined).then(() => wait(WIKIMEDIA_INTERVAL_MS));
    return request;
  }

  private musicBrainz<T>(path: string): Promise<T> {
    const request = this.musicBrainzQueue.then(() => getJson<T>(`${MUSICBRAINZ_URL}${path}`));
    // The next one waits for this one, failed or not, and then for the interval
    this.musicBrainzQueue = request
      .catch(() => undefined)
      .then(() => wait(MUSICBRAINZ_INTERVAL_MS));
    return request;
  }

  /** The article of an album or single found by searching Wikipedia */
  private searchAlbumArticle(query: AlbumQuery, artist: string, language: string) {
    const title = withoutEdition(searchTitle(query.title));
    return this.searchArticle(
      `${title} ${artist}`,
      language,
      (page) =>
        sameTitle(withoutDisambiguation(page.title), title) &&
        mentions(page.extract, artistNames(query.artists)),
    );
  }

  private searchArtistArticle(artist: string, language: string) {
    return this.searchArticle(
      artist,
      language,
      (page) => sameTitle(withoutDisambiguation(page.title), artist) && MUSICIAN.test(page.extract),
    );
  }

  /** First article of the language (then English) that the check accepts */
  private async searchArticle(
    search: string,
    language: string,
    accepts: (page: { title: string; extract: string }) => boolean,
  ): Promise<string> {
    for (const wiki of [...new Set([language, 'en'])]) {
      const result = await this.wikimedia<{
        query?: { pages?: { title: string; index?: number; extract?: string }[] };
      }>(
        `https://${wiki}.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=5` +
          `&gsrsearch=${encodeURIComponent(search)}&prop=extracts&exintro=1&explaintext=1` +
          `&exlimit=max&redirects=1&format=json&formatversion=2`,
      );
      const pages = (result.query?.pages ?? []).sort(
        (first, second) => (first.index ?? 0) - (second.index ?? 0),
      );
      const page = pages
        .map((entry) => ({ title: entry.title, extract: entry.extract?.trim() ?? '' }))
        .find((entry) => entry.extract && accepts(entry));
      if (page) return `${page.extract}\n\n(Wikipedia)`;
    }
    return '';
  }

  /**
   * Introduction of the Wikipedia article of a MusicBrainz entity, which is linked through its
   * Wikidata item. Empty when there is no article.
   */
  private wikipediaIntro(entity: string, language: string): Promise<string> {
    return this.once(`intro:${language}:${entity}`, () =>
      this.fetchWikipediaIntro(entity, language),
    );
  }

  private async fetchWikipediaIntro(entity: string, language: string): Promise<string> {
    const { relations = [] } = await this.musicBrainz<Relations>(`${entity}?inc=url-rels&fmt=json`);
    const item = relations
      .find((relation) => relation.type === 'wikidata')
      ?.url?.resource.match(/Q\d+$/)?.[0];
    if (!item) return '';

    const data = await this.wikimedia<{
      entities?: Record<string, { sitelinks?: Record<string, { title: string }> }>;
    }>(`${WIKIDATA_URL}?action=wbgetentities&ids=${item}&props=sitelinks&format=json`);
    const links = data.entities?.[item]?.sitelinks ?? {};

    const wiki = [language, 'en'].find((code) => links[`${code}wiki`]);
    if (!wiki) return '';

    const page = await this.wikimedia<{ query?: { pages?: { extract?: string }[] } }>(
      `https://${wiki}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1` +
        `&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(links[`${wiki}wiki`].title)}`,
    );
    const text = page.query?.pages?.[0]?.extract?.trim();

    // Wikipedia texts are free to reuse saying where they come from
    return text ? `${text}\n\n(Wikipedia)` : '';
  }
}
