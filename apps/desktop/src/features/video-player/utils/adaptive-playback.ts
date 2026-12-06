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

/** Part of the measured speed a stream may use: films have peaks well above their average */
const BANDWIDTH_MARGIN = 0.8;
/** After stalling, the next stream is this much lighter than the one that did not keep up */
const STEP_DOWN = 0.75;
const MIN_BITRATE = 1000;
/** Without knowing what was being sent */
const FALLBACK_BITRATE = 8000;

/** Bitrate (kbps) to ask for with a connection of this speed. */
export function bitrateForSpeed(speedKbps: number): number {
  return Math.max(MIN_BITRATE, Math.round(speedKbps * BANDWIDTH_MARGIN));
}

/**
 * Next thing to try after a problem, always lighter than the current one. `delivered` is the
 * bitrate (kbps) of what was being sent. null when there is nothing left.
 */
export function nextDelivery(
  current: DeliveryConstraints,
  mode: VideoPlaybackMode,
  problem: PlaybackProblem,
  delivered?: number,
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

  const ceiling = Math.min(
    current.maxBitrate ?? Number.POSITIVE_INFINITY,
    delivered || Number.POSITIVE_INFINITY,
  );
  if (ceiling <= MIN_BITRATE / STEP_DOWN) return null;

  return {
    ...current,
    // A remux that is still too slow can only be transcoded
    minimumMode: mode === 'direct' ? 'remux' : 'transcode',
    maxBitrate: Number.isFinite(ceiling)
      ? Math.max(MIN_BITRATE, Math.round(ceiling * STEP_DOWN))
      : FALLBACK_BITRATE,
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

/** Watches the playback status, sampled once per second. */
export function createPlaybackMonitor() {
  let settledAt = 0;
  let stalled = false;
  let samples: Array<{ at: number; start: boolean }> = [];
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

  const sample = (status: MpvPlaybackStatus, now = Date.now()): PlaybackProblem | null => {
    if (now < settledAt || status.seeking) return null;

    samples = samples.filter((item) => now - item.at < STALL_WINDOW_MS);
    if (status.pausedForCache) {
      samples.push({ at: now, start: !stalled });
    }
    stalled = status.pausedForCache;

    const stalls = samples.filter((item) => item.start).length;
    if (stalls >= MAX_STALLS || samples.length >= MAX_STALLED_SAMPLES) {
      return 'bandwidth';
    }

    const dropped = status.droppedFrames ?? 0;
    if (lastDropped !== null && !status.pausedForCache) {
      drops = [...drops, dropped - lastDropped].slice(-DROP_SAMPLES);
    }
    lastDropped = dropped;
    const bad = drops.filter((count) => count >= DROPS_PER_SAMPLE).length;
    return bad >= MAX_BAD_DROP_SAMPLES ? 'decode' : null;
  };

  return { reset, settle, sample };
}
