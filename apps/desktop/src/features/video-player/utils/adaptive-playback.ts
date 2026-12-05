import type { VideoPlaybackMode } from '@seerial/api';
import type { MpvPlaybackStatus } from '../hooks/use-mpv-player';

/** Why the current delivery is not good enough. */
export type PlaybackProblem = 'load' | 'bandwidth' | 'decode';

/** What is asked to the server. Empty: the original file. */
export interface DeliveryConstraints {
  minimumMode?: VideoPlaybackMode;
  /** kbps */
  maxBitrate?: number;
  maxHeight?: number;
}

/** kbps, from best to worst */
const BITRATE_LADDER = [20000, 12000, 8000, 4000, 2000, 1000];
/** Part of the measured speed a stream may use */
const BANDWIDTH_MARGIN = 0.75;
/** Without a measurement */
const FALLBACK_BITRATE = 8000;

/**
 * Next thing to try, always lighter than the current one: remux first (same picture), then
 * transcodes of less and less bitrate. null when there is nothing left.
 */
export function nextDelivery(
  current: DeliveryConstraints,
  mode: VideoPlaybackMode,
  problem: PlaybackProblem,
  measuredKbps?: number,
): DeliveryConstraints | null {
  if (problem === 'decode') {
    const maxHeight = mode === 'transcode' ? 720 : 1080;
    if (mode === 'transcode' && (current.maxHeight ?? 2160) <= maxHeight) return null;
    return { ...current, minimumMode: 'transcode', maxHeight };
  }

  if (problem === 'load') {
    if (mode === 'direct') return { ...current, minimumMode: 'remux' };
    if (mode === 'remux') return { ...current, minimumMode: 'transcode' };
    // A transcode that does not even load is not a matter of bitrate
    return null;
  }

  const ceiling = current.maxBitrate ?? Number.POSITIVE_INFINITY;
  const lower = BITRATE_LADDER.filter((bitrate) => bitrate < ceiling);
  if (!lower.length) return null;

  const budget = measuredKbps ? measuredKbps * BANDWIDTH_MARGIN : FALLBACK_BITRATE;
  const maxBitrate = lower.find((bitrate) => bitrate <= budget) ?? lower[lower.length - 1];
  return {
    ...current,
    // A remux that is still too slow can only be transcoded
    minimumMode: mode === 'direct' ? 'remux' : 'transcode',
    maxBitrate,
  };
}

/** Time after a load or a seek during which buffering is expected */
const SETTLE_MS = 8000;
const STALL_WINDOW_MS = 60_000;
const MAX_STALLS = 3;
const MAX_STALLED_SAMPLES = 8;
const DROP_SAMPLES = 10;
const MAX_BAD_DROP_SAMPLES = 8;
const DROPS_PER_SAMPLE = 5;

export interface DetectedProblem {
  problem: PlaybackProblem;
  measuredKbps?: number;
}

/** Watches the playback status, sampled once per second. */
export function createPlaybackMonitor() {
  let settledAt = 0;
  let stalled = false;
  let samples: Array<{ at: number; start: boolean; speed: number }> = [];
  let drops: number[] = [];
  let lastDropped: number | null = null;

  const settle = (now = Date.now()) => {
    settledAt = now + SETTLE_MS;
    stalled = false;
    drops = [];
    lastDropped = null;
  };

  const reset = (now = Date.now()) => {
    samples = [];
    settle(now);
  };

  const sample = (status: MpvPlaybackStatus, now = Date.now()): DetectedProblem | null => {
    if (now < settledAt || status.seeking) return null;

    samples = samples.filter((item) => now - item.at < STALL_WINDOW_MS);
    if (status.pausedForCache) {
      samples.push({ at: now, start: !stalled, speed: status.cacheSpeed ?? 0 });
    }
    stalled = status.pausedForCache;

    const stalls = samples.filter((item) => item.start).length;
    if (stalls >= MAX_STALLS || samples.length >= MAX_STALLED_SAMPLES) {
      // While stalled the player downloads as fast as the connection allows
      const speed = samples.reduce((sum, item) => sum + item.speed, 0) / samples.length;
      return { problem: 'bandwidth', measuredKbps: speed ? (speed * 8) / 1000 : undefined };
    }

    const dropped = status.droppedFrames ?? 0;
    if (lastDropped !== null && !status.pausedForCache) {
      drops = [...drops, dropped - lastDropped].slice(-DROP_SAMPLES);
    }
    lastDropped = dropped;
    const bad = drops.filter((count) => count >= DROPS_PER_SAMPLE).length;
    return bad >= MAX_BAD_DROP_SAMPLES ? { problem: 'decode' } : null;
  };

  return { reset, settle, sample };
}
