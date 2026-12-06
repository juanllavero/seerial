import type { MediaSegment, MediaSegments } from '@seerial/domain';
import { metadataProvider } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import logger from '@/utils/logger';

const segmentsLogger = logger.child({ category: 'Media Segments' });

const INTRO_DB_URL = 'https://api.theintrodb.org/v4/media';
const REQUEST_TIMEOUT_MS = 8000;

/** Found segments change little; unknown media may be submitted any day */
const FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const NOT_FOUND_TTL_MS = 24 * 60 * 60 * 1000;
/** Network errors and rate limits: try again soon */
const ERROR_TTL_MS = 10 * 60 * 1000;

const SEGMENT_TYPES = ['intro', 'recap', 'credits', 'preview'] as const;
type SegmentType = (typeof SEGMENT_TYPES)[number];

interface IntroDbTimestamp {
  start_ms?: number | null;
  end_ms?: number | null;
}

/** Media of TheIntroDB: a movie, or an episode by TMDB numbering */
export interface IntroDbQuery {
  tmdbId: number;
  season?: number;
  episode?: number;
  durationMs?: number;
}

/**
 * Segments of a TheIntroDB `/media` response, in seconds. Null when it has none.
 *
 * Intro and recap may start at null (the beginning); credits and preview may end at null (the end
 * of the video). A 0-length segment means "there is none".
 */
export function parseIntroDbResponse(body: unknown): MediaSegments | null {
  if (!body || typeof body !== 'object') return null;
  const data = body as Partial<Record<SegmentType, IntroDbTimestamp[]>>;

  const segments = Object.fromEntries(
    SEGMENT_TYPES.map((type) => [type, (data[type] ?? []).flatMap((t) => toSegment(type, t))]),
  ) as unknown as MediaSegments;

  return SEGMENT_TYPES.some((type) => segments[type].length > 0) ? segments : null;
}

function toSegment(type: SegmentType, timestamp: IntroDbTimestamp): MediaSegment[] {
  const startsAtEnd = type === 'credits' || type === 'preview';
  const startMs = timestamp.start_ms ?? (startsAtEnd ? null : 0);
  const endMs = timestamp.end_ms ?? (startsAtEnd ? null : undefined);

  if (startMs === null || endMs === undefined) return [];
  // "No segment": intro/recap ending at 0, credits/preview starting at 0
  if (startsAtEnd ? startMs <= 0 : endMs === 0) return [];
  if (endMs !== null && endMs <= startMs) return [];

  return [{ start: startMs / 1000, end: endMs === null ? null : endMs / 1000 }];
}

export function buildIntroDbUrl(query: IntroDbQuery): string {
  const params = new URLSearchParams({ tmdb_id: String(query.tmdbId) });
  if (query.season !== undefined && query.episode !== undefined) {
    params.set('season', String(query.season));
    params.set('episode', String(query.episode));
  }
  if (query.durationMs) params.set('duration_ms', String(Math.round(query.durationMs)));
  return `${INTRO_DB_URL}?${params.toString()}`;
}

interface CacheEntry {
  expiresAt: number;
  segments: Promise<MediaSegments | null>;
}

/**
 * Skippable parts of the videos (intro, recap, credits, preview) from TheIntroDB, a community
 * database that is queried without an API key. Asked by the server, so only its address reaches
 * TheIntroDB, and kept in memory: one request per video.
 */
export class MediaSegmentsService {
  private static cache = new Map<string, CacheEntry>();

  static async getForVideo(videoId: string): Promise<MediaSegments | null> {
    const cached = MediaSegmentsService.cache.get(videoId);
    if (cached && cached.expiresAt > Date.now()) return cached.segments;

    const entry: CacheEntry = {
      expiresAt: Date.now() + ERROR_TTL_MS,
      segments: MediaSegmentsService.load(videoId, (ttl) => {
        entry.expiresAt = Date.now() + ttl;
      }),
    };
    MediaSegmentsService.cache.set(videoId, entry);
    return entry.segments;
  }

  private static async load(
    videoId: string,
    keepFor: (ttlMs: number) => void,
  ): Promise<MediaSegments | null> {
    try {
      const query = await MediaSegmentsService.resolveQuery(videoId);
      if (!query) {
        keepFor(FOUND_TTL_MS);
        return null;
      }

      const response = await fetch(buildIntroDbUrl(query), {
        headers: { Accept: 'application/json', 'User-Agent': 'Seerial Media Server' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (response.status === 404) {
        keepFor(NOT_FOUND_TTL_MS);
        return null;
      }
      if (!response.ok) {
        segmentsLogger.warn({ videoId, status: response.status }, 'TheIntroDB request failed');
        return null;
      }

      const segments = parseIntroDbResponse(await response.json());
      keepFor(segments ? FOUND_TTL_MS : NOT_FOUND_TTL_MS);
      return segments;
    } catch (error) {
      segmentsLogger.warn({ videoId, error }, 'Could not get the segments from TheIntroDB');
      return null;
    }
  }

  /** TMDB id, and TMDB season and episode numbers for an episode. Null for extras or unmatched media */
  private static async resolveQuery(videoId: string): Promise<IntroDbQuery | null> {
    const video = await VideoModel.findOne({
      where: { id: videoId },
      relations: ['movie', 'episode', 'episode.season', 'episode.season.series'],
    });
    if (!video || video.extraType) return null;

    const durationMs = video.runtime > 0 ? video.runtime * 60 * 1000 : undefined;

    if (video.movie) {
      return video.movie.themdbId > 0 ? { tmdbId: video.movie.themdbId, durationMs } : null;
    }

    const episode = video.episode;
    const series = episode?.season?.series;
    if (!episode || !series || !(series.themdbId > 0)) return null;

    const numbers = await MediaSegmentsService.tmdbEpisodeNumbers(
      series.themdbId,
      series.episodeGroupId,
      episode.seasonNumber,
      episode.episodeNumber,
      episode.metadataSeason,
      episode.metadataEpisode,
    );
    return { tmdbId: series.themdbId, ...numbers, durationMs };
  }

  /**
   * The episode in TMDB's own numbering, which is how TheIntroDB is asked with a TMDB id. Mirrors
   * the scan: an episode group renumbers only the seasons TMDB does not have.
   */
  private static async tmdbEpisodeNumbers(
    tmdbId: number,
    episodeGroupId: string | null,
    season: number,
    episode: number,
    metadataSeason?: number | null,
    metadataEpisode?: number | null,
  ): Promise<{ season: number; episode: number }> {
    if (metadataSeason != null && metadataEpisode != null) {
      return { season: metadataSeason, episode: metadataEpisode };
    }
    if (!episodeGroupId) return { season, episode };

    const show = await metadataProvider.getTVShow(tmdbId, 'en-US').catch(() => null);
    if (show?.seasons?.some((s) => s.season_number === season)) return { season, episode };

    const group = await metadataProvider.getEpisodeGroup(episodeGroupId).catch(() => undefined);
    const match = group?.groups
      ?.find((g) => g.order === season)
      ?.episodes?.find((e) => e.order !== undefined && e.order + 1 === episode);

    return match?.season_number !== undefined && match.episode_number !== undefined
      ? { season: match.season_number, episode: match.episode_number }
      : { season, episode };
  }
}
