import { useMusicStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export const SPEEDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;
const LATENCY_KEY = 'lyrics-editor-latency-ms';
const SPEED_KEY = 'lyrics-editor-speed';
const POLL_MS = 60;
const LOAD_TIMEOUT_MS = 12000;
/** What a tap is late by: the time to react, plus what the sound takes to come out */
export const DEFAULT_LATENCY_MS = 250;
export const MAX_LATENCY_MS = 1000;

export function loadLatencyMs(): number {
  const raw = window.localStorage.getItem(LATENCY_KEY);
  const stored = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(stored) && stored >= 0 && stored <= MAX_LATENCY_MS
    ? stored
    : DEFAULT_LATENCY_MS;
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
  /** The song of the editor is loaded in the player and can be played */
  isReady: boolean;
  /** Position of the song in seconds, estimated between two readings of the player */
  now: () => number;
  play: (from?: number) => Promise<void>;
  pause: () => Promise<void>;
  seek: (to: number) => Promise<void>;
  changeSpeed: (direction: 1 | -1) => void;
}

const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * The song of the editor, played by the music player of the app (mpv), at a slower pace when asked.
 * `now()` is read synchronously when a key is pressed, so the time of a tap does not wait for the
 * player to answer.
 */
export function useSyncPlayer(songId: string): SyncPlayer {
  const setStoreIsPlaying = useMusicStore((state) => state.setIsPlaying);
  const isReady = useMusicStore((state) => state.currentSong?.id === songId && !state.isLoading);
  const [speed, setSpeedState] = useState(loadSpeed);
  const [isPlaying, setIsPlaying] = useState(false);
  const readingRef = useRef({ position: 0, at: performance.now() });
  const playingRef = useRef(false);
  const speedRef = useRef(speed);
  const startedRef = useRef(false);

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

  const pause = useCallback(async () => {
    setPlaying(false);
    await invoke('pause').catch(() => undefined);
  }, [setPlaying]);

  // The player starts the song it is given: it waits, paused, for the sync to begin
  useEffect(() => {
    if (isReady && !startedRef.current) void pause();
  }, [isReady, pause]);

  const waitUntilReady = useCallback(async () => {
    const limit = performance.now() + LOAD_TIMEOUT_MS;
    const loaded = () => {
      const state = useMusicStore.getState();
      return state.currentSong?.id === songId && !state.isLoading;
    };
    while (!loaded() && performance.now() < limit) await sleep(80);
    return loaded();
  }, [songId]);

  const seek = useCallback(async (to: number) => {
    const position = Math.max(0, to);
    readingRef.current = { position, at: performance.now() };
    await invoke('set_position', { position }).catch(() => undefined);
  }, []);

  const play = useCallback(
    async (from?: number) => {
      startedRef.current = true;
      if (!(await waitUntilReady())) return;
      if (from !== undefined) await seek(from);
      readingRef.current = { ...readingRef.current, at: performance.now() };
      await invoke('play').catch(() => undefined);
      setPlaying(true);

      // The player sometimes ignores the first order, right after loading the song
      await sleep(350);
      if (!playingRef.current) return;
      const paused = await invoke<boolean>('is_paused').catch(() => false);
      if (paused) await invoke('play').catch(() => undefined);
    },
    [seek, setPlaying, waitUntilReady],
  );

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
    () => ({ speed, isPlaying, isReady, now, play, pause, seek, changeSpeed }),
    [speed, isPlaying, isReady, now, play, pause, seek, changeSpeed],
  );
}
