import { invoke } from '@tauri-apps/api/core';
import { useSyncExternalStore } from 'react';
import { useSettingsStore } from '@/shared/stores/settings.store';

/**
 * With passthrough, a receiver stays silent for a few seconds each time the audio format changes,
 * and it only starts switching when it gets real audio: silence while paused is not enough. So the
 * content plays during the configured time and then goes back to where it started.
 */
/** Each kind of content has its own warm-up time: the receiver takes longer with some of them */
export type PlaybackKind = 'video' | 'music';

function getDelayMs(kind: PlaybackKind = 'video'): number {
  const { exclusiveAudio, audioStartDelayEnabled, audioStartDelay, musicStartDelay } =
    useSettingsStore.getState().settings;
  if (!exclusiveAudio || !audioStartDelayEnabled) return 0;
  return (kind === 'music' ? musicStartDelay : audioStartDelay) * 1000;
}

const isWindows = typeof navigator !== 'undefined' && /Windows/i.test(navigator.userAgent);

/** True while a warm-up is running: the position it plays meanwhile is not the song's. */
export const isPlaybackHolding = (): boolean => isHolding;

/** The latest warm-up: an older one that wakes up does nothing */
let currentHold = 0;
let isHolding = false;
const listeners = new Set<() => void>();
/** Output format of the last warm-up: with the same one the receiver has nothing to switch. */
let preparedFormat: string | null = null;

function setHolding(value: boolean): void {
  isHolding = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while a warm-up is running, to cover what is playing meanwhile. */
export const useIsWarmingUp = (): boolean => useSyncExternalStore(subscribe, () => isHolding);

/** To call when the audio output is released: the next playback needs a warm-up again. */
export function forgetPreparedFormat(): void {
  // On Windows with exclusive audio mpv keeps the device open (streaming silence) after a stop,
  // so the receiver still has the last format
  if (isWindows && useSettingsStore.getState().settings.exclusiveAudio) return;
  preparedFormat = null;
}

/** For when something else reopened the audio device in another format. */
export function invalidatePreparedFormat(): void {
  preparedFormat = null;
}

/** Format sent to the audio device, once mpv has opened it. */
async function getOutputFormat(): Promise<string | null> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const format = await invoke<string>('get_audio_output_format').catch(() => null);
    if (format) return format;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return null;
}

/** The picture stays covered until mpv has finished going back. */
async function waitForSeek(): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const status = await invoke<{ seeking: boolean }>('get_playback_status').catch(() => null);
    if (!status?.seeking) return;
  }
}
/** Where to go back to. Kept while warm-ups follow one another. */
let startPosition: number | null = null;

const getPosition = (): Promise<number | null> => invoke<number>('get_position').catch(() => null);

const getAudioTrack = (): Promise<number | null> =>
  invoke<number>('get_audio_track').catch(() => null);

/** For the user pausing or stopping: the pending warm-up must not move or start playback. */
export function cancelPlaybackHold(): void {
  currentHold += 1;
  setHolding(false);
  startPosition = null;
}

/** Call before loading a file that is going to be played: nothing sounds until it is started. */
export async function preparePlaybackHold({
  warmUp = true,
  sampleRate = 0,
  kind = 'video' as PlaybackKind,
} = {}): Promise<void> {
  cancelPlaybackHold();
  const enabled = warmUp && getDelayMs(kind) > 0;
  // With exclusive audio the stream always stays running, warm-up or not: mpv then does not
  // stop the device on pause or seek, which is what makes the receiver drop the format. It must
  // be set before the audio output opens, so it is not left to the warm-up.
  const keepStreamRunning = useSettingsStore.getState().settings.exclusiveAudio;
  await invoke('set_audio_stream_silence', { enabled: keepStreamRunning }).catch(console.error);
  // Only for music: a fixed rate keeps the device from being reopened between songs
  await invoke('set_audio_samplerate', {
    rate: keepStreamRunning ? sampleRate : 0,
  }).catch(console.error);
  if (enabled) await invoke('pause');
}

/**
 * Starts playback. With a warm-up configured, goes back to the starting position after it. Another
 * call during the warm-up starts it over, and only the last one goes back.
 *
 * @param onlyIfFormatChanges skips the warm-up when the output keeps the format of the last one
 * @param warmUp false plays without any warm-up (content that does not make the receiver switch)
 * @returns false when it was replaced or cancelled
 */
export async function playAfterDelay({
  onlyIfFormatChanges = false,
  warmUp = true,
  kind = 'video' as PlaybackKind,
} = {}): Promise<boolean> {
  currentHold += 1;
  const hold = currentHold;
  const delay = warmUp ? getDelayMs(kind) : 0;

  if (delay <= 0) {
    await invoke('play');
    return true;
  }

  let musicFormat: string | null = null;
  if (kind === 'music') {
    // The warm-up starts as soon as the user plays: the opening animation covers it, and the
    // song may begin before the animation ends
    musicFormat = await getOutputFormat();
    if (hold !== currentHold) return false;
    const needsWarmUp =
      !onlyIfFormatChanges || musicFormat === null || musicFormat !== preparedFormat;
    // PCM: the device streams a signal far below hearing while paused, which is enough for the
    // receiver to switch. Nothing plays, so there is nothing to go back to. It has its own time
    const isPcm = musicFormat !== null && !musicFormat.startsWith('spdif');
    const { musicWaitPaused, musicPcmStartDelay } = useSettingsStore.getState().settings;
    const waitsPaused = isPcm && musicWaitPaused;
    const waitMs = waitsPaused ? musicPcmStartDelay * 1000 : delay;
    if (waitsPaused) {
      setHolding(true);
      if (needsWarmUp) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        if (hold !== currentHold) return false;
      }
      preparedFormat = musicFormat;
      await invoke('play');
      setHolding(false);
      return true;
    }
  }

  setHolding(true);
  startPosition ??= await getPosition();
  await invoke('play');

  const format = await getOutputFormat();
  if (hold !== currentHold) return false;
  const isSameFormat = format !== null && format === preparedFormat;

  if (!onlyIfFormatChanges || !isSameFormat) {
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (hold !== currentHold) return false;

    preparedFormat = format;
    if (startPosition !== null) {
      await invoke('set_position', { position: startPosition });
      await waitForSeek();
      if (hold !== currentHold) return false;
    }
  }

  startPosition = null;
  setHolding(false);
  return true;
}

/**
 * For a song mpv went on to by itself: if it reopened the device in another format, the receiver
 * needs its warm-up, and the song starts over after it.
 *
 * @returns true when it did
 */
export async function warmUpIfFormatChanged(): Promise<boolean> {
  if (getDelayMs('music') <= 0 || isHolding) return false;
  const format = await invoke<string>('get_audio_output_format').catch(() => null);
  if (format === null || preparedFormat === null || format === preparedFormat) return false;

  await invoke('pause');
  await invoke('set_position', { position: 0 });
  await playAfterDelay({ onlyIfFormatChanges: true, kind: 'music' });
  return true;
}

/** Changes the audio track, with a warm-up if it is a different one and playback is running. */
export async function changeAudioWithDelay(change: () => Promise<unknown>): Promise<void> {
  const isPlaying = getDelayMs() > 0 && (isHolding || !(await invoke<boolean>('is_paused')));
  if (!isPlaying) {
    await change();
    return;
  }

  const previousTrack = await getAudioTrack();
  const position = startPosition ?? (await getPosition());
  await change();
  if (previousTrack !== null && previousTrack === (await getAudioTrack())) return;

  startPosition = position;
  void playAfterDelay().catch(console.error);
}
