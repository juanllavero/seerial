import { useMusicStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export const SPEEDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;
const LATENCY_KEY = 'lyrics-editor-latency-ms';
const SPEED_KEY = 'lyrics-editor-speed';
const POLL_MS = 60;
/** What a tap is late by: the time to react, plus what the sound takes to come out */
export const DEFAULT_LATENCY_MS = 250;
export const MAX_LATENCY_MS = 1000;

export function loadLatencyMs(): number {
  const raw = window.localStorage.getItem(LATENCY_KEY);
  const stored = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(stored) && stored >= 0 && stored <= 1000 ? stored : DEFAULT_LATENCY_MS;
}

export function saveLatencyMs(value: number): void {
  window.localStorage.setItem(LATENCY_KEY, String(value));
}

function loadSpeed(): number {
  const stored = Number(window.localStorage.getItem(SPEED_KEY));
  return SPEEDS.includes(stored as (typeof SPEEDS)[number]) ? stored : 0.7;
}

export interface SyncPlayer {
  speed: number;
  isPlaying: boolean;
  /** Position of the song in seconds, estimated between two readings of the player */
  now: () => number;
  play: (from?: number) => Promise<void>;
  pause: () => Promise<void>;
  seek: (to: number) => Promise<void>;
  changeSpeed: (direction: 1 | -1) => void;
}

/**
 * The song of the editor, played by the music player of the app (mpv), at a slower pace when asked.
 * `now()` is read synchronously when a key is pressed, so the time of a tap does not wait for the
 * player to answer.
 */
export function useSyncPlayer(): SyncPlayer {
  const setStoreIsPlaying = useMusicStore((state) => state.setIsPlaying);
  const [speed, setSpeedState] = useState(loadSpeed);
  const [isPlaying, setIsPlaying] = useState(false);
  const readingRef = useRef({ position: 0, at: performance.now() });
  const playingRef = useRef(false);
  const speedRef = useRef(speed);

  const applySpeed = useCallback((value: number) => {
    speedRef.current = value;
    void invoke('set_speed', { speed: value }).catch(() => undefined);
  }, []);

  useEffect(() => {
    applySpeed(speedRef.current);
    const timer = window.setInterval(() => {
      const before = performance.now();
      invoke<number>('get_position')
        .then((position) => {
          // The reading belongs to the middle of the call
          readingRef.current = { position, at: (before + performance.now()) / 2 };
        })
        .catch(() => undefined);
    }, POLL_MS);

    return () => {
      window.clearInterval(timer);
      void invoke('set_speed', { speed: 1 }).catch(() => undefined);
    };
  }, [applySpeed]);

  const now = useCallback(() => {
    const { position, at } = readingRef.current;
    if (!playingRef.current) return position;
    return position + ((performance.now() - at) / 1000) * speedRef.current;
  }, []);

  const setPlaying = useCallback(
    (value: boolean) => {
      playingRef.current = value;
      setIsPlaying(value);
      setStoreIsPlaying(value);
    },
    [setStoreIsPlaying],
  );

  const seek = useCallback(async (to: number) => {
    const position = Math.max(0, to);
    readingRef.current = { position, at: performance.now() };
    await invoke('set_position', { position }).catch(() => undefined);
  }, []);

  const play = useCallback(
    async (from?: number) => {
      if (from !== undefined) await seek(from);
      readingRef.current = { ...readingRef.current, at: performance.now() };
      await invoke('play').catch(() => undefined);
      setPlaying(true);
    },
    [seek, setPlaying],
  );

  const pausePlayback = useCallback(async () => {
    setPlaying(false);
    await invoke('pause').catch(() => undefined);
  }, [setPlaying]);

  const changeSpeed = useCallback(
    (direction: 1 | -1) => {
      const index = SPEEDS.indexOf(speedRef.current as (typeof SPEEDS)[number]);
      const next = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, index + direction))];
      window.localStorage.setItem(SPEED_KEY, String(next));
      setSpeedState(next);
      applySpeed(next);
    },
    [applySpeed],
  );

  return useMemo(
    () => ({ speed, isPlaying, now, play, pause: pausePlayback, seek, changeSpeed }),
    [speed, isPlaying, now, play, pausePlayback, seek, changeSpeed],
  );
}
