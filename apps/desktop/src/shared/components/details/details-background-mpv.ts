import { invoke } from '@tauri-apps/api/core';
import { setVideoBehind } from '@/shared/components/glass/video-behind';
import type { ThemeMusicVolume } from '@/shared/stores';

const READY_POLL_INTERVAL_MS = 250;
const FADE_OUT_DURATION_MS = 350;
const FADE_OUT_STEPS = 7;

let mpvCommandQueue: Promise<void> = Promise.resolve();

const APP_SHELL_BACKGROUND_PROPERTY = '--seerial-app-shell-background';
const APP_SHELL_BACKGROUND_VALUES = {
  opaque: 'rgb(0 0 0)',
  transparent: 'transparent',
  videoOverlay: 'rgb(0 0 0 / 75%)',
} as const;

export type AppShellBackgroundMode = 'opaque' | 'transparent' | 'video-overlay';

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export function enqueueMpvCommand<T>(task: () => Promise<T>): Promise<T> {
  const run = mpvCommandQueue.then(task, task);
  mpvCommandQueue = run.then(
    () => undefined,
    () => undefined,
  );

  return run;
}

/**
 * Resolves once every queued theme music command ran. Leaving a details page fades its music
 * out and then stops mpv: a video loaded before that stop was killed by it.
 */
export function waitForMpvCommands(): Promise<void> {
  return mpvCommandQueue;
}

/**
 * mpv volume (100 = the file as is) of the theme music. It plays under the interface, so even the
 * highest level stays below full volume. (The old 100-150 were all full volume: mpv caps at 130.)
 */
export function getBackgroundPlaybackVolume(volume: ThemeMusicVolume): number {
  switch (volume) {
    case 'off':
      return 0;
    case 'low':
      return 40;
    case 'medium':
      return 55;
    case 'high':
      return 75;
    case 'veryHigh':
      return 90;
    default:
      return 55;
  }
}

/** For theme videos the server has not measured: they are usually mixed quieter than songs. */
const DEFAULT_THEME_VIDEO_GAIN_DB = 4;
/** `volume-max` of mpv */
const MAX_MPV_VOLUME = 130;

/** The gain the server gives in the URL of a theme video so that all of them sound as loud. */
export function getThemeVideoGainDb(signedUrl: string): number {
  const gain = new URL(signedUrl, 'http://localhost').searchParams.get('gain');
  const gainDb = gain ? Number(gain) : Number.NaN;
  return Number.isFinite(gainDb) ? gainDb : DEFAULT_THEME_VIDEO_GAIN_DB;
}

/** Adds dB to an mpv volume, which is cubic: dB = 60 * log10(volume / 100). */
export function addGainToMpvVolume(volume: number, gainDb: number): number {
  return Math.min(MAX_MPV_VOLUME, volume * 10 ** (gainDb / 60));
}

export async function waitForMediaReady(
  timeoutMs: number,
  isCancelled: () => boolean,
): Promise<boolean> {
  const startedAt = Date.now();

  const pollUntilReady = async (): Promise<boolean> => {
    if (Date.now() - startedAt >= timeoutMs || isCancelled()) {
      return false;
    }

    try {
      const duration = await invoke<number>('get_duration');
      if (Number.isFinite(duration) && duration > 0) {
        return true;
      }
    } catch {
      // Ignore transient MPV readiness failures while the file is loading.
    }

    await sleep(READY_POLL_INTERVAL_MS);
    return pollUntilReady();
  };

  return pollUntilReady();
}

export async function fadeOutAndStopMpv(
  restoreVolume: number,
  isCancelled: () => boolean,
): Promise<void> {
  let currentVolume = restoreVolume;

  try {
    currentVolume = await invoke<number>('get_volume');
  } catch {
    currentVolume = restoreVolume;
  }

  const safeCurrentVolume = Number.isFinite(currentVolume) ? Math.max(0, currentVolume) : 0;
  const stepDelayMs = Math.max(1, Math.floor(FADE_OUT_DURATION_MS / FADE_OUT_STEPS));

  const fadeStep = async (step: number): Promise<void> => {
    if (step < 0 || isCancelled()) {
      return;
    }

    const nextVolume = safeCurrentVolume * (step / FADE_OUT_STEPS);
    await invoke('set_volume', { volume: nextVolume }).catch(() => undefined);
    await sleep(stepDelayMs);
    await fadeStep(step - 1);
  };

  await fadeStep(FADE_OUT_STEPS - 1);

  await Promise.all([
    invoke('stop').catch(() => undefined),
    invoke('embed_mpv').catch(() => undefined),
    invoke('set_volume', { volume: restoreVolume }).catch(() => undefined),
  ]);
}

export function setAppShellBackground(mode: AppShellBackgroundMode): void {
  const backgroundColor =
    mode === 'opaque'
      ? APP_SHELL_BACKGROUND_VALUES.opaque
      : mode === 'transparent'
        ? APP_SHELL_BACKGROUND_VALUES.transparent
        : APP_SHELL_BACKGROUND_VALUES.videoOverlay;

  document.documentElement.style.setProperty(APP_SHELL_BACKGROUND_PROPERTY, backgroundColor);
  setVideoBehind('theme', mode !== 'opaque');
}

export function resetAppShellBackground(): void {
  document.documentElement.style.removeProperty(APP_SHELL_BACKGROUND_PROPERTY);
  setVideoBehind('theme', false);
}
