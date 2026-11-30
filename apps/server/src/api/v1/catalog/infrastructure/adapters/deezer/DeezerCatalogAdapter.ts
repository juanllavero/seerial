import type {
  CatalogAlbum,
  CatalogAlbumDetail,
  CatalogArtist,
  CatalogArtistDetail,
  CatalogArtistRef,
  CatalogRecordType,
  CatalogSearchResult,
  CatalogTrack,
} from '@seerial/domain';
import logger from '@/utils/logger';
import type { CatalogProviderPort } from '../../../application/ports/CatalogProviderPort';

const deezerLogger = logger.child({ category: 'Deezer' });

const API_URL = 'https://api.deezer.com';
const REQUEST_TIMEOUT_MS = 10_000;
/** Deezer allows ~50 requests every 5 seconds per IP */
const MAX_CONCURRENT_REQUESTS = 4;
const QUOTA_ERROR_CODE = 4;
const MAX_CACHE_ENTRIES = 3000;

const MINUTE = 60_000;
const TTL = {
  search: 10 * MINUTE,
  details: 6 * 60 * MINUTE,
  chart: 60 * MINUTE,
};

// Raw shapes of the Deezer API (only the fields used)
interface DeezerArtist {
  id: number;
  name: string;
  picture_xl?: string;
  picture_big?: string;
  nb_fan?: number;
}

interface DeezerAlbumRef {
  id: number;
  title: string;
  cover_xl?: string;
  cover_big?: string;
}

interface DeezerTrack {
  id: number;
  title: string;
  duration: number;
  track_position?: number;
  disk_number?: number;
  explicit_lyrics?: boolean;
  isrc?: string;
  release_date?: string;
  artist: DeezerArtist;
  contributors?: (DeezerArtist & { role?: string })[];
  album?: DeezerAlbumRef;
}

interface DeezerAlbum extends DeezerAlbumRef {
  record_type?: string;
  nb_tracks?: number;
  explicit_lyrics?: boolean;
  release_date?: string;
  label?: string;
  duration?: number;
  genres?: { data?: { name: string }[] };
  artist?: DeezerArtist;
  contributors?: DeezerArtist[];
}

interface DeezerList<T> {
  data?: T[];
  total?: number;
  next?: string;
}

interface DeezerError {
  error?: { type?: string; message?: string; code?: number };
}

const id = (value: number | string | undefined) => (value === undefined ? '' : String(value));

function artistRef(artist: DeezerArtist | undefined): CatalogArtistRef {
  return { id: id(artist?.id), name: artist?.name ?? '' };
}

function recordType(value: string | undefined): CatalogRecordType {
  if (value === 'single' || value === 'ep' || value === 'compile') return value;
  return 'album';
}

function toTrack(track: DeezerTrack, album?: DeezerAlbumRef): CatalogTrack {
  const sourceAlbum = track.album ?? album;
  const main = track.contributors?.filter((artist) => !artist.role || artist.role === 'Main');
  const artists = (main && main.length > 0 ? main : [track.artist]).map(artistRef);
  return {
    id: id(track.id),
    title: track.title,
    artists,
    albumId: sourceAlbum ? id(sourceAlbum.id) : null,
    albumTitle: sourceAlbum?.title ?? null,
    coverUrl: sourceAlbum?.cover_xl || sourceAlbum?.cover_big || null,
    duration: track.duration ?? 0,
    trackNumber: track.track_position ?? 0,
    discNumber: track.disk_number ?? 1,
    explicit: !!track.explicit_lyrics,
    isrc: track.isrc,
    releaseDate: track.release_date,
    libraryMatch: null,
  };
}

function toAlbum(album: DeezerAlbum, fallbackArtist?: DeezerArtist): CatalogAlbum {
  return {
    id: id(album.id),
    title: album.title,
    artist: artistRef(album.artist ?? fallbackArtist),
    coverUrl: album.cover_xl || album.cover_big || null,
    releaseDate: album.release_date ?? '',
    recordType: recordType(album.record_type),
    trackCount: album.nb_tracks ?? 0,
    explicit: !!album.explicit_lyrics,
    libraryMatch: null,
  };
}

function toArtist(artist: DeezerArtist): CatalogArtist {
  return {
    id: id(artist.id),
    name: artist.name,
    pictureUrl: artist.picture_xl || artist.picture_big || null,
    fans: artist.nb_fan ?? 0,
    libraryMatch: null,
  };
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Deezer public API (no key needed) */
export class DeezerCatalogAdapter implements CatalogProviderPort {
  private readonly cache = new Map<string, { expires: number; value: unknown }>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  private async acquire(): Promise<void> {
    if (this.active < MAX_CONCURRENT_REQUESTS) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve));
    this.active++;
  }

  private release(): void {
    this.active--;
    this.waiting.shift()?.();
  }

  private remember(key: string, value: unknown, ttl: number): void {
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { expires: Date.now() + ttl, value });
  }

  /** GET with cache, request de-duplication, concurrency limit and a retry on quota errors */
  private async get<T>(path: string, ttl: number): Promise<T | null> {
    const cached = this.cache.get(path);
    if (cached && cached.expires > Date.now()) return cached.value as T;

    const pending = this.inFlight.get(path);
    if (pending) return pending as Promise<T | null>;

    const request = (async () => {
      for (let attempt = 0; attempt < 3; attempt++) {
        await this.acquire();
        try {
          const response = await fetch(`${API_URL}${path}`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          if (!response.ok) {
            deezerLogger.warn({ path, status: response.status }, 'Deezer request failed');
            return null;
          }
          const body = (await response.json()) as T & DeezerError;
          if (body.error) {
            if (body.error.code === QUOTA_ERROR_CODE && attempt < 2) {
              await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
              continue;
            }
            // Unknown ids answer with an error object: treat them as not found
            return null;
          }
          this.remember(path, body, ttl);
          return body;
        } catch (error) {
          deezerLogger.warn(
            { path, err: error instanceof Error ? error.message : error },
            'Deezer request error',
          );
          return null;
        } finally {
          this.release();
        }
      }
      return null;
    })();

    this.inFlight.set(path, request);
    try {
      return await request;
    } finally {
      this.inFlight.delete(path);
    }
  }

  async search(query: string, limit: number): Promise<CatalogSearchResult> {
    const q = encodeURIComponent(query.trim());
    const [tracks, albums, artists] = await Promise.all([
      this.get<DeezerList<DeezerTrack>>(`/search?q=${q}&limit=${limit}`, TTL.search),
      this.get<DeezerList<DeezerAlbum>>(`/search/album?q=${q}&limit=${limit}`, TTL.search),
      this.get<DeezerList<DeezerArtist>>(`/search/artist?q=${q}&limit=${limit}`, TTL.search),
    ]);
    return {
      tracks: (tracks?.data ?? []).map((track) => toTrack(track)),
      albums: (albums?.data ?? []).map((album) => toAlbum(album)),
      artists: (artists?.data ?? []).map(toArtist),
    };
  }

  async getTrack(trackId: string): Promise<CatalogTrack | null> {
    const track = await this.get<DeezerTrack>(`/track/${encodeURIComponent(trackId)}`, TTL.details);
    return track ? toTrack(track) : null;
  }

  async getAlbum(albumId: string): Promise<CatalogAlbumDetail | null> {
    const safeId = encodeURIComponent(albumId);
    const [album, tracks] = await Promise.all([
      this.get<DeezerAlbum>(`/album/${safeId}`, TTL.details),
      this.get<DeezerList<DeezerTrack>>(`/album/${safeId}/tracks?limit=300`, TTL.details),
    ]);
    if (!album) return null;

    return {
      ...toAlbum(album),
      genres: (album.genres?.data ?? []).map((genre) => genre.name),
      label: album.label ?? '',
      duration: album.duration ?? 0,
      tracks: (tracks?.data ?? []).map((track) => ({
        ...toTrack(track, album),
        releaseDate: album.release_date,
      })),
    };
  }

  async getArtist(artistId: string): Promise<CatalogArtistDetail | null> {
    const artist = await this.get<DeezerArtist>(
      `/artist/${encodeURIComponent(artistId)}`,
      TTL.details,
    );
    if (!artist) return null;

    const [topTracks, releases, related] = await Promise.all([
      this.getArtistTopTracks(artistId, 10),
      this.getArtistAlbums(artistId, 100),
      this.getRelatedArtists(artistId, 12),
    ]);

    return {
      ...toArtist(artist),
      topTracks,
      albums: releases.filter(
        (album) => album.recordType === 'album' || album.recordType === 'compile',
      ),
      singles: releases.filter(
        (album) => album.recordType === 'single' || album.recordType === 'ep',
      ),
      related,
    };
  }

  async findArtistByName(name: string): Promise<CatalogArtist | null> {
    const list = await this.get<DeezerList<DeezerArtist>>(
      `/search/artist?q=${encodeURIComponent(name)}&limit=5`,
      TTL.details,
    );
    const candidates = list?.data ?? [];
    const wanted = normalize(name);
    const exact = candidates.find((artist) => normalize(artist.name) === wanted);
    const best = exact ?? candidates[0];
    return best ? toArtist(best) : null;
  }

  async getArtistAlbums(artistId: string, limit: number): Promise<CatalogAlbum[]> {
    const safeId = encodeURIComponent(artistId);
    const [artist, list] = await Promise.all([
      this.get<DeezerArtist>(`/artist/${safeId}`, TTL.details),
      this.get<DeezerList<DeezerAlbum>>(`/artist/${safeId}/albums?limit=${limit}`, TTL.details),
    ]);
    return (list?.data ?? [])
      .map((album) => toAlbum(album, artist ?? undefined))
      .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate));
  }

  async getArtistTopTracks(artistId: string, limit: number): Promise<CatalogTrack[]> {
    const list = await this.get<DeezerList<DeezerTrack>>(
      `/artist/${encodeURIComponent(artistId)}/top?limit=${limit}`,
      TTL.details,
    );
    return (list?.data ?? []).map((track) => toTrack(track));
  }

  async getRelatedArtists(artistId: string, limit: number): Promise<CatalogArtist[]> {
    const list = await this.get<DeezerList<DeezerArtist>>(
      `/artist/${encodeURIComponent(artistId)}/related?limit=${limit}`,
      TTL.details,
    );
    return (list?.data ?? []).map(toArtist);
  }

  async getArtistRadio(artistId: string, limit: number): Promise<CatalogTrack[]> {
    const list = await this.get<DeezerList<DeezerTrack>>(
      `/artist/${encodeURIComponent(artistId)}/radio?limit=${limit}`,
      TTL.search,
    );
    return (list?.data ?? []).map((track) => toTrack(track));
  }

  async getChartTracks(limit: number): Promise<CatalogTrack[]> {
    const list = await this.get<DeezerList<DeezerTrack>>(
      `/chart/0/tracks?limit=${limit}`,
      TTL.chart,
    );
    return (list?.data ?? []).map((track) => toTrack(track));
  }

  async getChartAlbums(limit: number): Promise<CatalogAlbum[]> {
    const list = await this.get<DeezerList<DeezerAlbum>>(
      `/chart/0/albums?limit=${limit}`,
      TTL.chart,
    );
    return (list?.data ?? []).map((album) => toAlbum(album));
  }

  async getChartArtists(limit: number): Promise<CatalogArtist[]> {
    const list = await this.get<DeezerList<DeezerArtist>>(
      `/chart/0/artists?limit=${limit}`,
      TTL.chart,
    );
    return (list?.data ?? []).map(toArtist);
  }
}
