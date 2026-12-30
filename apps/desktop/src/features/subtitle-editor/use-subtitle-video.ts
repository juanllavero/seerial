import { getSignedVideoStreamUrlPassthrough, type SubtitleTarget } from '@seerial/api';
import { useServerStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMpvPlayer } from '@/features/video-player/hooks/use-mpv-player';
import {
  resetAppShellBackground,
  setAppShellBackground,
  waitForMpvCommands,
} from '@/shared/components/details/details-background-mpv';
import { useVideoBehind } from '@/shared/components/glass/video-behind';

export const SPEEDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1] as const;
const SPEED_KEY = 'subtitle-editor-speed';
const LATENCY_KEY = 'subtitle-editor-latency-ms';
const POLL_MS = 60;
const LOAD_TIMEOUT_MS = 60000;
const SEEK_SETTLE_MS = 120;
export const DEFAULT_LATENCY_MS = 200;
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
  return SPEEDS.includes(stored as (typeof SPEEDS)[number]) ? stored : 1;
}

export type VideoStatus = 'loading' | 'ready' | 'error';

export interface SubtitleVideo {
  status: VideoStatus;
  speed: number;
  isPlaying: boolean;
  duration: number;
  /** Position of the video in seconds, estimated between two readings of the player */
  now: () => number;
  play: (from?: number) => Promise<void>;
  pause: () => Promise<void>;
  seek: (to: number) => Promise<void>;
  changeSpeed: (direction: 1 | -1) => void;
  /** Stops the video and gives the screen back to the app */
  close: () => Promise<void>;
}

/**
 * The video being subtitled, played by mpv under the (transparent) interface. It starts paused and
 * without its own subtitles: the ones being edited are drawn by the editor.
 */
export function useSubtitleVideo(target: SubtitleTarget, reapplySettings: () => Promise<void>) {
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const mpv = useMpvPlayer();
  useVideoBehind();
  const [status, setStatus] = useState<VideoStatus>('loading');
  const [speed, setSpeedState] = useState(loadSpeed);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const readingRef = useRef({ position: 0, at: performance.now() });
  const playingRef = useRef(false);
  const seekAtRef = useRef(Number.NEGATIVE_INFINITY);
  const speedRef = useRef(speed);
  const closedRef = useRef(false);

  const filePath = target.filePath ?? '';
  const { collectionId, albumId, playlistId } = target;

  useEffect(() => {
    setAppShellBackground('transparent');
    return () => resetAppShellBackground();
  }, []);

  // Loads the video, paused
  useEffect(() => {
    if (!serverUrl || !filePath) return;
    let cancelled = false;
    closedRef.current = false;

    const load = async () => {
      try {
        await mpv.embedMpv();
        // The theme music of the page we come from may still be fading out and stopping mpv
        await waitForMpvCommands();
        if (cancelled) return;
        await reapplySettings();
        const url = await getSignedVideoStreamUrlPassthrough({
          filePath,
          collectionId,
          albumId,
          playlistId,
          expiresIn: '12h',
        });
        if (!url) throw new Error('The server did not provide a stream URL for this video');

        const [, ready] = await Promise.all([
          // Decoded: what goes bit for bit to a receiver cannot be slowed down
          mpv.loadUrl(`${serverUrl}${url}`, null, true),
          mpv.waitForReady(LOAD_TIMEOUT_MS),
        ]);
        if (cancelled) return;
        if (!ready) throw new Error('Timed out waiting for the video');

        await invoke('pause').catch(() => undefined);
        // The subtitles are the ones of the editor
        await invoke('set_subtitle_track', { trackId: 0 }).catch(() => undefined);
        await invoke('set_speed', { speed: speedRef.current }).catch(() => undefined);
        setDuration(await invoke<number>('get_duration').catch(() => 0));
        setStatus('ready');
      } catch (error) {
        console.error(error);
        if (!cancelled) setStatus('error');
      }
    };
    void load();

    return () => {
      cancelled = true;
    };
    // The video is loaded once for the file being edited
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  }, [
    serverUrl,
    filePath,
    collectionId,
    albumId,
    playlistId,
    reapplySettings,
    mpv.waitForReady,
    mpv.loadUrl,
    mpv.embedMpv,
  ]);

  useEffect(() => {
    if (status !== 'ready') return;
    const timer = window.setInterval(() => {
      const before = performance.now();
      invoke<number>('get_position')
        .then((position) => {
          // Right after a jump the player still answers where it was
          if (before < seekAtRef.current + SEEK_SETTLE_MS) return;
          // The reading belongs to the middle of the call
          readingRef.current = { position, at: (before + performance.now()) / 2 };
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [status]);

  const now = useCallback(() => {
    const { position, at } = readingRef.current;
    if (!playingRef.current) return position;
    return position + ((performance.now() - at) / 1000) * speedRef.current;
  }, []);

  const setPlaying = useCallback((value: boolean) => {
    playingRef.current = value;
    setIsPlaying(value);
  }, []);

  const pause = useCallback(async () => {
    setPlaying(false);
    await invoke('pause').catch(() => undefined);
  }, [setPlaying]);

  const seek = useCallback(async (to: number) => {
    const position = Math.max(0, to);
    readingRef.current = { position, at: performance.now() };
    seekAtRef.current = performance.now();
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

  const changeSpeed = useCallback((direction: 1 | -1) => {
    const index = SPEEDS.indexOf(speedRef.current as (typeof SPEEDS)[number]);
    const next = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, index + direction))];
    speedRef.current = next;
    window.localStorage.setItem(SPEED_KEY, String(next));
    setSpeedState(next);
    void invoke('set_speed', { speed: next }).catch(() => undefined);
  }, []);

  const close = useCallback(async () => {
    if (closedRef.current) return;
    closedRef.current = true;
    setPlaying(false);
    await invoke('set_speed', { speed: 1 }).catch(() => undefined);
    await mpv.stop();
    await mpv.embedMpv();
  }, [mpv.stop, mpv.embedMpv, setPlaying]);

  // Leaving by any road leaves mpv as it was found
  useEffect(
    () => () => {
      if (!closedRef.current) void close();
    },
    [close],
  );

  return useMemo<SubtitleVideo>(
    () => ({ status, speed, isPlaying, duration, now, play, pause, seek, changeSpeed, close }),
    [status, speed, isPlaying, duration, now, play, pause, seek, changeSpeed, close],
  );
}
