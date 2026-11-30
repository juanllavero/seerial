import logger from '@/utils/logger';
import type {
  ExternalLyrics,
  LyricsProviderPort,
  LyricsQuery,
} from '../../../application/ports/LyricsProviderPort';

const lrclibLogger = logger.child({ category: 'LRCLIB' });

const API_URL = 'https://lrclib.net/api';
const REQUEST_TIMEOUT_MS = 8000;
/** LRCLIB asks clients to identify themselves */
const USER_AGENT = 'SeerialMusic/0.2';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 1000;
/** Accepted difference between the catalog duration and the lyrics one */
const DURATION_TOLERANCE_S = 4;

interface LrclibRecord {
  trackName?: string;
  artistName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

function toLyrics(record: LrclibRecord | null | undefined): ExternalLyrics | null {
  if (!record || record.instrumental) return null;
  const synced = record.syncedLyrics?.trim() || null;
  const plain = record.plainLyrics?.trim() || null;
  return synced || plain ? { synced, plain } : null;
}

/** Synced lyrics from LRCLIB (free, no key) */
export class LrclibLyricsAdapter implements LyricsProviderPort {
  private readonly cache = new Map<string, { expires: number; value: ExternalLyrics | null }>();

  async find(query: LyricsQuery): Promise<ExternalLyrics | null> {
    const key = `${query.artist}|${query.title}|${Math.round(query.duration)}`.toLowerCase();
    const cached = this.cache.get(key);
    if (cached && cached.expires > Date.now()) return cached.value;

    const value = (await this.getExact(query)) ?? (await this.searchBest(query));
    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { expires: Date.now() + CACHE_TTL_MS, value });
    return value;
  }

  private async request<T>(path: string): Promise<T | null> {
    try {
      const response = await fetch(`${API_URL}${path}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) return null;
      return (await response.json()) as T;
    } catch (error) {
      lrclibLogger.warn(
        { path, err: error instanceof Error ? error.message : error },
        'LRCLIB request failed',
      );
      return null;
    }
  }

  private async getExact(query: LyricsQuery): Promise<ExternalLyrics | null> {
    const params = new URLSearchParams({
      track_name: query.title,
      artist_name: query.artist,
      duration: String(Math.round(query.duration)),
    });
    if (query.album) params.set('album_name', query.album);
    return toLyrics(await this.request<LrclibRecord>(`/get?${params.toString()}`));
  }

  private async searchBest(query: LyricsQuery): Promise<ExternalLyrics | null> {
    const params = new URLSearchParams({ track_name: query.title, artist_name: query.artist });
    const results = (await this.request<LrclibRecord[]>(`/search?${params.toString()}`)) ?? [];
    const candidates = results.filter(
      (record) =>
        !record.instrumental &&
        (!query.duration ||
          !record.duration ||
          Math.abs(record.duration - query.duration) <= DURATION_TOLERANCE_S),
    );
    // Prefer synced lyrics
    const best = candidates.find((record) => !!record.syncedLyrics) ?? candidates[0];
    return toLyrics(best);
  }
}
