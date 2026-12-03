import type {
  CatalogAlbum,
  CatalogAlbumDetail,
  CatalogArtist,
  CatalogArtistDetail,
  CatalogHome,
  CatalogSearchResult,
  CatalogShelf,
  CatalogTrack,
  LyricsLine,
  MusicDownloadState,
} from '@seerial/domain';
import type { PlayHistoryPort } from '@/api/v1/music/application/ports/PlayHistoryPort';
import { findLyricsForSong } from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import logger from '@/utils/logger';
import { buildLyricsFromLrc } from '@/utils/lyricsParser';
import type { CatalogProviderPort } from '../../application/ports/CatalogProviderPort';
import type { LibraryMatcherPort } from '../../application/ports/LibraryMatcherPort';
import type { LyricsProviderPort } from '../../application/ports/LyricsProviderPort';
import { artistKey } from '../../application/services/TitleMatching';

const browserLogger = logger.child({ category: 'Catalog' });

const SEARCH_LIMIT = 25;
const HOME_TTL_MS = 6 * 60 * 60 * 1000;
const NEW_RELEASE_DAYS = 180;
const SEED_ARTISTS = 6;

type DownloadStates = (catalogTrackIds: string[]) => Promise<Map<string, MusicDownloadState>>;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const value = key(item);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

/** Lines without timestamps (plain lyrics): shown as they are, without sync */
function plainLyrics(text: string): LyricsLine[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .map((line) =>
      line
        ? { agent: 'v1' as const, startTime: 0, plainText: { original: line } }
        : { agent: 'v1' as const, startTime: 0, isBlank: true },
    );
}

/**
 * Browsing of the public catalog for a user: every result says whether it is already in the
 * library (`libraryMatch`) and whether it is being added (`downloadState`).
 */
export class CatalogBrowser {
  private readonly homeCache = new Map<string, { expires: number; home: CatalogHome }>();

  constructor(
    private readonly catalog: CatalogProviderPort,
    private readonly matcher: LibraryMatcherPort,
    private readonly lyrics: LyricsProviderPort,
    private readonly history: PlayHistoryPort,
    private readonly downloadStates: DownloadStates,
  ) {}

  private async decorateTracks(
    tracks: CatalogTrack[],
    allowed: string[] | null,
  ): Promise<CatalogTrack[]> {
    const [matched, states] = await Promise.all([
      this.matcher.matchTracks(tracks, allowed),
      this.downloadStates(tracks.map((track) => track.id)),
    ]);
    return matched.map((track) => ({ ...track, downloadState: states.get(track.id) ?? null }));
  }

  async search(query: string, allowed: string[] | null): Promise<CatalogSearchResult> {
    const term = query.trim().slice(0, 100);
    if (term.length < 2) return { tracks: [], albums: [], artists: [] };
    const result = await this.catalog.search(term, SEARCH_LIMIT);
    const [tracks, albums, artists] = await Promise.all([
      this.decorateTracks(result.tracks, allowed),
      this.matcher.matchAlbums(result.albums, allowed),
      this.matcher.matchArtists(result.artists, allowed),
    ]);
    return { tracks, albums, artists };
  }

  async getTrack(id: string, allowed: string[] | null): Promise<CatalogTrack | null> {
    const track = await this.catalog.getTrack(id);
    if (!track) return null;
    const [decorated] = await this.decorateTracks([track], allowed);
    return decorated;
  }

  async getAlbum(id: string, allowed: string[] | null): Promise<CatalogAlbumDetail | null> {
    const album = await this.catalog.getAlbum(id);
    if (!album) return null;
    const [[matchedAlbum], tracks] = await Promise.all([
      this.matcher.matchAlbums([album], allowed),
      this.decorateTracks(album.tracks, allowed),
    ]);
    return { ...matchedAlbum, tracks };
  }

  async getArtist(id: string, allowed: string[] | null): Promise<CatalogArtistDetail | null> {
    const artist = await this.catalog.getArtist(id);
    if (!artist) return null;
    const [[matchedArtist], topTracks, albums, singles, related] = await Promise.all([
      this.matcher.matchArtists([artist], allowed),
      this.decorateTracks(artist.topTracks, allowed),
      this.matcher.matchAlbums(artist.albums, allowed),
      this.matcher.matchAlbums(artist.singles, allowed),
      this.matcher.matchArtists(artist.related, allowed),
    ]);
    return { ...matchedArtist, topTracks, albums, singles, related };
  }

  /** Endless list of songs to keep playing after the queue ends ("Autoplay") */
  async getRadio(
    seed: { artistName?: string; catalogArtistId?: string },
    allowed: string[] | null,
  ): Promise<CatalogTrack[]> {
    const artistId =
      seed.catalogArtistId ??
      (seed.artistName ? (await this.catalog.findArtistByName(seed.artistName))?.id : undefined);
    if (!artistId) return [];
    const tracks = await this.catalog.getArtistRadio(artistId, 25);
    return this.decorateTracks(shuffle(tracks), allowed);
  }

  async getLyrics(id: string): Promise<LyricsLine[]> {
    const track = await this.catalog.getTrack(id);
    if (!track) return [];

    const [matched] = await this.matcher.matchTracks([track], null);
    if (matched?.libraryMatch?.songId) {
      const local = await findLyricsForSong(matched.libraryMatch.songId).catch(() => []);
      if (local.length > 0) return local;
    }

    const found = await this.lyrics.find({
      title: track.title,
      artist: track.artists[0]?.name ?? '',
      album: track.albumTitle,
      duration: track.duration,
    });
    if (found?.synced) return buildLyricsFromLrc(found.synced);
    if (found?.plain) return plainLyrics(found.plain);
    return [];
  }

  /** Home page rows, personalized with the history and the artists of the library */
  async getHome(userId: string, allowed: string[] | null, refresh = false): Promise<CatalogHome> {
    const cacheKey = `${userId}|${allowed?.join(',') ?? '*'}`;
    const cached = this.homeCache.get(cacheKey);
    if (!refresh && cached && cached.expires > Date.now()) return cached.home;

    const home = await this.buildHome(userId, allowed).catch((error: unknown) => {
      browserLogger.error({ err: error }, 'Could not build the catalog home');
      return { shelves: [] } satisfies CatalogHome;
    });
    if (home.shelves.length > 0)
      this.homeCache.set(cacheKey, { expires: Date.now() + HOME_TTL_MS, home });
    return home;
  }

  private async buildHome(userId: string, allowed: string[] | null): Promise<CatalogHome> {
    const [topArtists, libraryArtists] = await Promise.all([
      this.history.getTopArtists(userId, 30, SEED_ARTISTS),
      this.matcher.getLibraryArtistNames(allowed),
    ]);
    const seedNames = uniqueBy([...topArtists, ...shuffle(libraryArtists)], artistKey).slice(
      0,
      SEED_ARTISTS,
    );
    const seeds = (
      await Promise.all(seedNames.map((name) => this.catalog.findArtistByName(name)))
    ).filter((artist): artist is CatalogArtist => !!artist);

    const [forYou, newReleases, radio, discover, chartTracks, chartAlbums] = await Promise.all([
      this.buildForYou(seeds.slice(0, 3)),
      this.buildNewReleases(seeds),
      seeds[0] ? this.catalog.getArtistRadio(seeds[0].id, 20) : Promise.resolve([]),
      this.buildDiscoverArtists(seeds),
      this.catalog.getChartTracks(20),
      this.catalog.getChartAlbums(15),
    ]);

    const [
      forYouTracks,
      radioTracks,
      chartTrackRows,
      releaseAlbums,
      discoverArtists,
      chartAlbumRows,
    ] = await Promise.all([
      this.decorateTracks(forYou, allowed),
      this.decorateTracks(radio, allowed),
      this.decorateTracks(chartTracks, allowed),
      this.matcher.matchAlbums(newReleases, allowed),
      this.matcher.matchArtists(discover, allowed),
      this.matcher.matchAlbums(chartAlbums, allowed),
    ]);

    const shelves: CatalogShelf[] = [];
    const notInLibrary = forYouTracks.filter((track) => !track.libraryMatch).slice(0, 20);
    if (notInLibrary.length > 0) {
      shelves.push({
        id: 'for-you',
        title: 'Para ti',
        subtitle: 'Basado en lo que escuchas',
        tracks: notInLibrary,
      });
    }
    if (releaseAlbums.length > 0) {
      shelves.push({
        id: 'new-releases',
        title: 'Nuevos lanzamientos de tus artistas',
        albums: releaseAlbums,
      });
    }
    if (radioTracks.length > 0 && seeds[0]) {
      shelves.push({
        id: 'because',
        title: `Porque escuchas a ${seeds[0].name}`,
        tracks: radioTracks,
      });
    }
    const newArtists = discoverArtists.filter((artist) => !artist.libraryMatch).slice(0, 15);
    if (newArtists.length > 0) {
      shelves.push({
        id: 'discover-artists',
        title: 'Artistas que te pueden gustar',
        artists: newArtists,
      });
    }
    if (chartTrackRows.length > 0) {
      shelves.push({ id: 'chart-tracks', title: 'Lo más escuchado', tracks: chartTrackRows });
    }
    if (chartAlbumRows.length > 0) {
      shelves.push({ id: 'chart-albums', title: 'Álbumes del momento', albums: chartAlbumRows });
    }
    return { shelves };
  }

  private async buildForYou(seeds: CatalogArtist[]): Promise<CatalogTrack[]> {
    const related = (
      await Promise.all(seeds.map((seed) => this.catalog.getRelatedArtists(seed.id, 4)))
    ).flatMap((artists) => artists.slice(0, 2));
    const tracks = (
      await Promise.all(related.map((artist) => this.catalog.getArtistTopTracks(artist.id, 4)))
    ).flat();
    return shuffle(uniqueBy(tracks, (track) => track.id));
  }

  private async buildNewReleases(seeds: CatalogArtist[]): Promise<CatalogAlbum[]> {
    const since = new Date(Date.now() - NEW_RELEASE_DAYS * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const albums = (
      await Promise.all(seeds.map((seed) => this.catalog.getArtistAlbums(seed.id, 10)))
    ).flat();
    return uniqueBy(albums, (album) => album.id)
      .filter((album) => album.releaseDate >= since)
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))
      .slice(0, 15);
  }

  private async buildDiscoverArtists(seeds: CatalogArtist[]): Promise<CatalogArtist[]> {
    const related = (
      await Promise.all(seeds.slice(0, 4).map((seed) => this.catalog.getRelatedArtists(seed.id, 6)))
    ).flat();
    const seedKeys = new Set(seeds.map((seed) => artistKey(seed.name)));
    return shuffle(
      uniqueBy(related, (artist) => artist.id).filter(
        (artist) => !seedKeys.has(artistKey(artist.name)),
      ),
    );
  }
}
