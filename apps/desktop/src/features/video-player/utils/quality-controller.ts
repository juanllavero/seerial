import type { MpvPlaybackStatus } from '../hooks/use-mpv-player';
import { bitrateForSpeed } from './adaptive-playback';

/**
 * Decides, while a lighter stream than the original plays, when to measure the connection again and
 * when to act before it stalls. Measuring only with enough buffered makes it harmless: the few
 * seconds it takes come out of the buffer.
 */

const HEALTHY_BUFFER_S = 10;
const LOW_BUFFER_S = 5;
/** Near the end the buffer empties by itself */
const END_MARGIN_S = 30;
const FIRST_PROBE_MS = 30_000;
const MAX_PROBE_MS = 120_000;
/** After lowering the quality, time before trying to raise it */
const HOLD_MS = 60_000;
const MAX_HOLD_MS = 8 * 60_000;
/** A step up smaller than this is not worth it */
const WORTH_RAISING = 1.25;
/** Going back to the original means reloading: only with two measurements that allow it */
const ORIGINAL_CONFIRMATIONS = 2;

export type QualityStep =
  | { type: 'raise'; maxBitrate: number }
  | { type: 'original'; maxBitrate: number }
  | null;

export function createQualityController() {
  let nextProbeAt = 0;
  let interval = FIRST_PROBE_MS;
  let hold = HOLD_MS;
  let loweredAt = 0;
  let healthy = false;
  let confirmations = 0;

  /** After a load or a seek the buffer starts empty. */
  const settle = (now = Date.now()) => {
    healthy = false;
    nextProbeAt = Math.max(nextProbeAt, now + FIRST_PROBE_MS);
  };

  const lowered = (now = Date.now()) => {
    // Lowered again soon after: the connection is unstable, wait longer before raising
    hold = now - loweredAt < 2 * hold ? Math.min(hold * 2, MAX_HOLD_MS) : HOLD_MS;
    loweredAt = now;
    confirmations = 0;
    interval = FIRST_PROBE_MS;
    healthy = false;
    nextProbeAt = now + hold;
  };

  /** What to do with this sample of the playback status (one per second). */
  const check = (status: MpvPlaybackStatus, now = Date.now()): 'lower' | 'probe' | null => {
    // Seeking empties the buffer: it has to fill again before its level means anything
    if (status.seeking) healthy = false;
    const buffered = status.cacheDuration;
    if (typeof buffered !== 'number' || status.seeking) return null;

    if (buffered >= HEALTHY_BUFFER_S) healthy = true;
    const remaining = (status.duration ?? 0) - (status.position ?? 0);
    if (healthy && buffered < LOW_BUFFER_S && remaining > END_MARGIN_S) {
      healthy = false;
      return 'lower';
    }
    return buffered >= HEALTHY_BUFFER_S && now >= nextProbeAt ? 'probe' : null;
  };

  /** What a measurement allows. `delivered` and `original` are kbps. */
  const measured = (
    speed: number | undefined,
    delivered: number,
    original: number | undefined,
    now = Date.now(),
  ): QualityStep => {
    const maxBitrate = speed ? bitrateForSpeed(speed) : 0;
    if (original && maxBitrate >= original) {
      nextProbeAt = now + FIRST_PROBE_MS;
      if (++confirmations >= ORIGINAL_CONFIRMATIONS) {
        confirmations = 0;
        return { type: 'original', maxBitrate };
      }
    } else {
      confirmations = 0;
    }

    if (maxBitrate >= delivered * WORTH_RAISING) {
      interval = FIRST_PROBE_MS;
      nextProbeAt = now + interval;
      return { type: 'raise', maxBitrate };
    }
    // Nothing better for now: ask less often
    if (!confirmations) {
      nextProbeAt = now + interval;
      interval = Math.min(interval * 2, MAX_PROBE_MS);
    }
    return null;
  };

  /** The server has nothing better to send. */
  const capped = (now = Date.now()) => {
    nextProbeAt = now + MAX_PROBE_MS;
  };

  return { settle, lowered, capped, check, measured };
}
