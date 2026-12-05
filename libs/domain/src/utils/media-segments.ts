import type { MediaSegment, MediaSegments } from '../interfaces/media-info';

/** Without segment data, the next episode is offered when this many seconds are left */
export const NEXT_EPISODE_SECONDS_LEFT = 90;
/** With credits followed by more content (a post-credits scene), only at the very end */
export const NEXT_EPISODE_AFTER_EXTRA_SECONDS_LEFT = 10;
/** Credits and previews closer than this to the end, or to each other, end the video */
const ENDING_GAP_SECONDS = 20;
/** The skip button goes away this close to the end of its segment */
const MIN_SKIP_SECONDS = 1;

export type SkipSegmentKind = 'intro' | 'recap' | 'credits';

export interface PlaybackSegmentState {
  /** Segment being played that can be skipped, and where it ends */
  skip: { kind: SkipSegmentKind; to: number } | null;
  /** Whether to offer the next episode now */
  showNextEpisode: boolean;
}

/**
 * Start of the credits and previews that run until the end of the video, with no content after
 * them. Null when no credits or preview reach the end.
 */
export function findEndingStart(segments: MediaSegments, duration: number): number | null {
  if (!(duration > 0)) return null;

  const ending = [...segments.credits, ...segments.preview]
    .map((segment) => ({ start: segment.start, end: segment.end ?? duration }))
    .sort((a, b) => b.end - a.end);

  let from = duration;
  for (const segment of ending) {
    if (segment.end < from - ENDING_GAP_SECONDS) break;
    from = Math.min(from, segment.start);
  }
  return from < duration ? from : null;
}

/** When the next episode is offered: at the credits that end the video, or near the end */
function nextEpisodeFrom(segments: MediaSegments | null, duration: number): number {
  if (!segments) return duration - NEXT_EPISODE_SECONDS_LEFT;

  const endingStart = findEndingStart(segments, duration);
  if (endingStart !== null) return endingStart;

  return segments.credits.length > 0
    ? duration - NEXT_EPISODE_AFTER_EXTRA_SECONDS_LEFT
    : duration - NEXT_EPISODE_SECONDS_LEFT;
}

const isPlaying = (segment: MediaSegment, end: number, position: number) =>
  position >= segment.start && position < end - MIN_SKIP_SECONDS;

/**
 * What the player offers at `position`: skipping the intro or recap, skipping credits followed by
 * more content, or the next episode once the credits that end the video start. Without segments,
 * only the next episode near the end.
 */
export function getPlaybackSegmentState(
  segments: MediaSegments | null,
  position: number,
  duration: number,
): PlaybackSegmentState {
  if (!(duration > 0)) return { skip: null, showNextEpisode: false };

  const showNextEpisode = position >= nextEpisodeFrom(segments, duration);
  if (!segments) return { skip: null, showNextEpisode };

  for (const kind of ['intro', 'recap'] as const) {
    const segment = segments[kind].find((s) => isPlaying(s, s.end ?? duration, position));
    if (segment) return { skip: { kind, to: segment.end ?? duration }, showNextEpisode };
  }

  // Credits that end the video are not skipped: the next episode is offered instead
  const endingStart = findEndingStart(segments, duration) ?? duration;
  const credits = segments.credits.find(
    (s) => s.end !== null && s.start < endingStart && isPlaying(s, s.end, position),
  );
  if (credits?.end != null) {
    return { skip: { kind: 'credits', to: credits.end }, showNextEpisode };
  }

  return { skip: null, showNextEpisode };
}
