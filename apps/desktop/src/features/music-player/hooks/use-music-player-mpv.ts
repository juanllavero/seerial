import { getSignedSongStreamUrl } from '@seerial/api';
import {
  getSongMatchGainDb,
  getSongPlaybackFilePath,
  RepeateMode,
  type Song,
} from '@seerial/domain';
import { type NextSong, useMusicStore, useServerStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useRef } from 'react';
import { shallow } from 'zustand/shallow';
import { downloadedSongFile } from '@/features/downloads/songs';
import { useSettingsStore } from '@/shared/stores';
import {
  cancelPlaybackHold,
  forgetPreparedFormat,
  isPlaybackHolding,
  playAfterDelay,
  preparePlaybackHold,
  warmUpIfFormatChanged,
} from '@/shared/utils/playback-delay';
import { isGenuineEnd } from '@/shared/utils/playback-end';

const READY_POLL_INTERVAL_MS = 250;
const LOAD_TIMEOUT_MS = 5000;

/**
 * Gain (dB, never positive) a song plays with. A song with an Atmos version is matched to it; the
 * rest take the gain the server computed to bring the whole collection to the same loudness (none
 * while that is off). A song that is itself Atmos is bitstreamed and is never touched.
 */
function getPlaybackGainDb(
  song: Parameters<typeof getSongMatchGainDb>[0] & {
    hasDolbyAtmos?: boolean;
    volumeGainDb?: number | null;
  },
  preferAtmos: boolean,
): number {
  if (song.atmosFileSrc || song.hasDolbyAtmos) return getSongMatchGainDb(song, preferAtmos);
  return Math.min(0, song.volumeGainDb ?? 0);
}
/**
 * Gain a song plays with inside the queue. Songs of an album played in order share the one of the
 * loudest: with one each, the level would jump between songs that run into each other.
 */
function getQueueGainDb(song: Song, preferAtmos: boolean): number {
  const { isShuffling, songQueue } = useMusicStore.getState();
  if (isShuffling || !song.albumId) return getPlaybackGainDb(song, preferAtmos);
  return Math.min(
    getPlaybackGainDb(song, preferAtmos),
    ...songQueue
      .filter((other) => other.albumId === song.albumId)
      .map((other) => getPlaybackGainDb(other, preferAtmos)),
  );
}

/** Seconds before the end at which the next song is handed to mpv */
const QUEUE_NEXT_SECONDS = 30;
/** Polls after a gapless change during which the output format may still change */
const FORMAT_CHECKS = 6;

/** Address mpv loads a song from: a downloaded one plays from the device */
async function getSongUrl(filePath: string, serverUrl: string): Promise<string | null> {
  const local = downloadedSongFile(filePath);
  if (local) return local;
  const signedUrl = await getSignedSongStreamUrl({ filePath, expiresIn: '10m', isDesktop: true });
  return signedUrl ? `${serverUrl}${signedUrl}` : null;
}

/**
 * Hands mpv what follows the current song (nothing with a null path).
 *
 * @returns false when it was not done: the song changed meanwhile, or mpv had already moved on
 */
async function queueInMpv(
  filePath: string | null,
  gainDb: number,
  serverUrl: string,
  isStillCurrent: () => boolean,
): Promise<boolean> {
  const url = filePath ? await getSongUrl(filePath, serverUrl) : null;
  if (!isStillCurrent() || (filePath && !url)) return false;
  const done = await invoke<boolean>('queue_next', { url, gainDb });
  return done && isStillCurrent();
}

/** Songs that end before their real end this many times in a row stop the queue instead of skipping on. */
const MAX_CONSECUTIVE_PREMATURE_ENDS = 3;
const SONG_STARTED_SECONDS = 3;
interface PlaybackStatus {
  position?: number;
  duration?: number;
  eofReached: boolean;
  playlistPos?: number;
  idleActive: boolean;
}

interface PlaybackResumeState {
  position: number;
  shouldPlay: boolean;
}

export interface UseMusicPlayerMpvResult {
  isAtmosActive: boolean;
  isAtmosAvailable: boolean;
  togglePlayPause: () => Promise<void>;
  stopPlayback: () => void;
  toggleAtmos: () => Promise<void>;
  getActivePlaybackPosition: () => Promise<number>;
  getActivePlaybackDuration: () => Promise<number>;
  setActivePlaybackPosition: (position: number) => Promise<void>;
}

async function waitForAudioReady(timeoutMs: number): Promise<boolean> {
  const startedAt = Date.now();

  const pollUntilReady = async (): Promise<boolean> => {
    if (Date.now() - startedAt >= timeoutMs) {
      return false;
    }

    try {
      const duration = await invoke<number>('get_duration');
      if (Number.isFinite(duration) && duration > 0) {
        return true;
      }
    } catch {
      // Keep polling until timeout to allow MPV metadata parsing.
    }

    await new Promise<void>((resolve) => setTimeout(resolve, READY_POLL_INTERVAL_MS));
    return pollUntilReady();
  };

  return pollUntilReady();
}

/** Stops the music and closes its player. */
export async function stopMusic(): Promise<void> {
  cancelPlaybackHold();
  forgetPreparedFormat();
  const stopped = invoke('stop').catch(console.error);
  useMusicStore.getState().resetPlayerState();
  await stopped;
}

/**
 * Encapsulates all MPV native player calls for the music player.
 * Components should use this hook instead of calling invoke() directly.
 */
export function useMusicPlayerMpv(): UseMusicPlayerMpvResult {
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const {
    currentSong,
    isPlaying,
    duration,
    isShown,
    playbackVersion,
    isAtmosEnabled,
    setIsPlaying,
    setIsLoading,
    setCurrentTime,
    setDuration,
    setProgress,
    setIsAtmosEnabled,
    handleNext,
  } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      isPlaying: state.isPlaying,
      duration: state.duration,
      isShown: state.isShown,
      playbackVersion: state.playbackVersion,
      isAtmosEnabled: state.isAtmosEnabled,
      setIsPlaying: state.setIsPlaying,
      setIsLoading: state.setIsLoading,
      setCurrentTime: state.setCurrentTime,
      setDuration: state.setDuration,
      setProgress: state.setProgress,
      setIsAtmosEnabled: state.setIsAtmosEnabled,
      handleNext: state.handleNext,
    }),
    shallow,
  );

  const loadAttemptRef = useRef(0);
  const eofGuardRef = useRef(false);
  // Last position seen while the song was really playing, and how many songs in a row ended early
  const lastPlayingPositionRef = useRef(0);
  const prematureEndsRef = useRef(0);
  const pendingResumeRef = useRef<PlaybackResumeState | null>(null);
  // Gapless: the song mpv has ready after this one, the one picked for it, and what is left to do
  // once it has moved on to it
  const queuedRef = useRef<{ key: string; next: NextSong } | null>(null);
  const isQueueingRef = useRef(false);
  const pickedRef = useRef<{ from: unknown[]; next: NextSong | null } | null>(null);
  const adoptedVersionRef = useRef<number | null>(null);
  const formatChecksRef = useRef(0);

  const getActivePlaybackStatus = useCallback(
    (): Promise<PlaybackStatus> => invoke<PlaybackStatus>('get_playback_status'),
    [],
  );

  const getActivePlaybackPosition = useCallback(
    (): Promise<number> => invoke<number>('get_position'),
    [],
  );

  const getActivePlaybackDuration = useCallback(
    (): Promise<number> => invoke<number>('get_duration'),
    [],
  );

  const setActivePlaybackPosition = useCallback(async (position: number): Promise<void> => {
    await invoke('set_position', { position });
  }, []);

  const updatePlaybackProgress = useCallback(
    (statusPosition: number) => {
      // During the receiver warm-up the song plays hidden and then goes back: the lyrics and the
      // progress must not follow it
      if (isPlaybackHolding()) return;
      setCurrentTime(statusPosition);
      const safeDuration = duration > 0 ? duration : (currentSong?.duration ?? 0);

      if (safeDuration > 0) {
        setProgress((statusPosition / safeDuration) * 100);
      }
    },
    [currentSong?.duration, duration, setCurrentTime, setProgress],
  );

  /** Moves on after EOF, unless the source keeps failing before its real end. */
  const handleSongEnded = useCallback(
    (songDuration: number | undefined) => {
      eofGuardRef.current = true;
      window.setTimeout(() => {
        eofGuardRef.current = false;
      }, 200);

      // EOF far from the end means the source failed (no audio device, cut stream, bad file)
      if (!isGenuineEnd(lastPlayingPositionRef.current, songDuration ?? duration)) {
        prematureEndsRef.current += 1;

        if (prematureEndsRef.current >= MAX_CONSECUTIVE_PREMATURE_ENDS) {
          // Skipping through the whole queue in silence helps nobody: stay here, paused
          setIsPlaying(false);
          return;
        }
      }

      if (useMusicStore.getState().repeateMode === RepeateMode.REPEAT_ONE) {
        // mpv sits at EOF (keep-open): rewind and play the same song again
        lastPlayingPositionRef.current = 0;
        void invoke('set_position', { position: 0 })
          .then(() => invoke('play'))
          .catch(console.error);
        return;
      }

      lastPlayingPositionRef.current = 0;
      handleNext();
    },
    [duration, handleNext, setIsPlaying],
  );

  const trackSongPosition = useCallback(
    (status: PlaybackStatus) => {
      if (typeof status.position !== 'number' || !Number.isFinite(status.position)) {
        return;
      }

      updatePlaybackProgress(status.position);

      if (status.eofReached) {
        return;
      }

      lastPlayingPositionRef.current = status.position;
      if (status.position > SONG_STARTED_SECONDS) {
        prematureEndsRef.current = 0;
      }
    },
    [updatePlaybackProgress],
  );

  /** The next song, the same one while nothing it depends on changes (shuffle picks at random) */
  const pickNextSong = useCallback((): NextSong | null => {
    const {
      currentSong: song,
      songQueue,
      repeateMode,
      isShuffling,
      peekNext,
    } = useMusicStore.getState();
    const from = [song, songQueue, repeateMode, isShuffling];
    if (!pickedRef.current?.from.every((value, i) => value === from[i])) {
      pickedRef.current = { from, next: peekNext() };
    }
    return pickedRef.current.next;
  }, []);

  /** What mpv should have ready now: nothing until the end of the song is near */
  const planNextSong = useCallback(
    ({ position, duration: length }: PlaybackStatus) => {
      const { repeateMode, isAtmosEnabled: preferAtmos } = useMusicStore.getState();
      // Repeating one song rewinds it when it ends
      const isNear =
        typeof position === 'number' &&
        typeof length === 'number' &&
        length - position <= QUEUE_NEXT_SECONDS &&
        repeateMode !== RepeateMode.REPEAT_ONE;
      const next = isNear ? pickNextSong() : null;
      if (!next) return { next, filePath: null, gainDb: 0, key: null };
      const filePath = getSongPlaybackFilePath(next.song, preferAtmos);
      const gainDb = getQueueGainDb(next.song, preferAtmos);
      return { next, filePath, gainDb, key: `${next.song.id}|${filePath}|${gainDb}` };
    },
    [pickNextSong],
  );

  /** Near the end of a song, hands the next one to mpv, and keeps it up to date. */
  const syncQueuedSong = useCallback(
    async (status: PlaybackStatus) => {
      if (isQueueingRef.current || isPlaybackHolding() || status.eofReached) return;
      const { next, filePath, gainDb, key } = planNextSong(status);
      if (key === (queuedRef.current?.key ?? null)) return;

      const attempt = loadAttemptRef.current;
      isQueueingRef.current = true;
      try {
        const isStillCurrent = () => attempt === loadAttemptRef.current;
        if (await queueInMpv(filePath, gainDb, serverUrl, isStillCurrent)) {
          queuedRef.current = next && key ? { key, next } : null;
        }
      } finally {
        isQueueingRef.current = false;
      }
    },
    [planNextSong, serverUrl],
  );

  /** mpv went on to the queued song by itself: the player follows without loading anything. */
  const followQueuedSong = useCallback((status: PlaybackStatus): boolean => {
    const queued = queuedRef.current;
    // Idle: it could not open the queued song
    const failed = status.idleActive;
    if (!queued || (status.playlistPos !== 1 && !failed)) return false;

    queuedRef.current = null;
    loadAttemptRef.current += 1;
    lastPlayingPositionRef.current = 0;
    void invoke('keep_current_only').catch(console.error);
    const { advanceTo, playbackVersion: version } = useMusicStore.getState();
    // When it failed it is loaded again, the usual way
    if (!failed) {
      adoptedVersionRef.current = version + 1;
      formatChecksRef.current = FORMAT_CHECKS;
    }
    advanceTo(queued.next);
    return true;
  }, []);

  const processPlaybackStatus = useCallback(
    (status: PlaybackStatus) => {
      // While a source is loading the status still belongs to the previous one (possibly at EOF)
      if (useMusicStore.getState().isLoading) {
        return;
      }

      if (followQueuedSong(status)) return;

      if (formatChecksRef.current > 0) {
        formatChecksRef.current -= 1;
        void warmUpIfFormatChanged().catch(console.error);
      }

      trackSongPosition(status);

      if (typeof status.duration === 'number' && Number.isFinite(status.duration)) {
        setDuration(status.duration);
      }

      if (status.eofReached && !eofGuardRef.current) {
        handleSongEnded(status.duration);
      }

      void syncQueuedSong(status).catch(console.error);
    },
    [followQueuedSong, handleSongEnded, setDuration, syncQueuedSong, trackSongPosition],
  );

  const loadMpvSource = useCallback(
    async (
      filePath: string,
      attempt: number,
      resume?: PlaybackResumeState,
      gainDb = 0,
    ): Promise<boolean> => {
      // Loading replaces whatever was queued
      queuedRef.current = null;
      formatChecksRef.current = 0;
      const url = await getSongUrl(filePath, serverUrl);

      if (!url || attempt !== loadAttemptRef.current) {
        return false;
      }

      const shouldPlay = resume?.shouldPlay ?? true;
      if (shouldPlay) {
        await preparePlaybackHold({
          sampleRate: useSettingsStore.getState().settings.musicSampleRate,
          kind: 'music',
        });
      } else {
        cancelPlaybackHold();
        await invoke('pause');
      }

      // The lyrics follow this position: it must not keep the previous song's while the warm-up
      // holds the updates back
      const startPosition = resume?.position ?? 0;
      setCurrentTime(startPosition);
      setProgress(0);

      // Only the video pages apply the audio settings: without this, music started before any
      // video is decoded to PCM and the receiver never gets the Atmos stream
      const { exclusiveAudio, receiverFormats } = useSettingsStore.getState().settings;
      await invoke('set_audio_exclusive', {
        enabled: exclusiveAudio,
        codecs: receiverFormats,
      }).catch(console.error);

      await invoke('load_url', { url, gainDb });

      const ready = await waitForAudioReady(LOAD_TIMEOUT_MS);
      if (!ready || attempt !== loadAttemptRef.current) {
        return false;
      }

      if (resume) {
        await invoke('set_position', { position: resume.position });
        setCurrentTime(resume.position);
      }

      if (resume && !resume.shouldPlay) {
        setIsPlaying(false);
        return true;
      }

      // The receiver only needs a warm-up when the output format changes. Songs in the format it
      // already has follow one another without one
      const started = await playAfterDelay({ onlyIfFormatChanges: true, kind: 'music' });
      // Replaced by another song or source while waiting
      if (attempt !== loadAttemptRef.current) return false;
      if (started) setIsPlaying(true);
      return true;
    },
    [serverUrl, setCurrentTime, setIsPlaying, setProgress],
  );

  const loadCurrentSong = useCallback(async () => {
    // Already playing: mpv got there by itself
    const adopted = adoptedVersionRef.current;
    adoptedVersionRef.current = null;
    if (adopted === useMusicStore.getState().playbackVersion) return;

    const downloaded = !!currentSong && !!downloadedSongFile(currentSong.fileSrc);
    if (!currentSong || (!serverUrl && !downloaded) || !isShown) {
      return;
    }

    const currentAttempt = ++loadAttemptRef.current;
    const resume = pendingResumeRef.current ?? undefined;
    pendingResumeRef.current = null;
    // Read the preference from the store so toggling it never reloads the song on its own.
    const filePath = getSongPlaybackFilePath(currentSong, useMusicStore.getState().isAtmosEnabled);
    setIsLoading(true);

    try {
      await loadMpvSource(
        filePath,
        currentAttempt,
        resume,
        getQueueGainDb(currentSong, useMusicStore.getState().isAtmosEnabled),
      );
    } catch (error) {
      console.error(error);
      setIsPlaying(false);
    } finally {
      if (currentAttempt === loadAttemptRef.current) {
        setIsLoading(false);
      }
    }
  }, [currentSong, isShown, loadMpvSource, serverUrl, setIsLoading, setIsPlaying]);

  const toggleAtmos = useCallback(async () => {
    if (!currentSong?.atmosFileSrc || !serverUrl || !isShown) {
      return;
    }

    const nextEnabled = !isAtmosEnabled;
    const currentAttempt = ++loadAttemptRef.current;
    setIsLoading(true);

    try {
      const resume: PlaybackResumeState = {
        position: await getActivePlaybackPosition(),
        shouldPlay: isPlaying,
      };
      setIsAtmosEnabled(nextEnabled);

      const loaded = await loadMpvSource(
        getSongPlaybackFilePath(currentSong, nextEnabled),
        currentAttempt,
        resume,
        getQueueGainDb(currentSong, nextEnabled),
      ).catch((error) => {
        console.error(error);
        return false;
      });

      if (loaded || currentAttempt !== loadAttemptRef.current) {
        return;
      }

      // The new source failed to load: restore the previous one at the same position.
      setIsAtmosEnabled(!nextEnabled);
      await loadMpvSource(
        getSongPlaybackFilePath(currentSong, !nextEnabled),
        currentAttempt,
        resume,
        getQueueGainDb(currentSong, !nextEnabled),
      );
    } catch (error) {
      console.error(error);
    } finally {
      if (currentAttempt === loadAttemptRef.current) {
        setIsLoading(false);
      }
    }
  }, [
    currentSong,
    getActivePlaybackPosition,
    isAtmosEnabled,
    isPlaying,
    isShown,
    loadMpvSource,
    serverUrl,
    setIsAtmosEnabled,
    setIsLoading,
  ]);

  const togglePlayPause = useCallback(async () => {
    cancelPlaybackHold();
    try {
      if (isPlaying) {
        await invoke('pause');
        setIsPlaying(false);
      } else {
        await invoke('play');
        setIsPlaying(true);
      }
    } catch (error) {
      console.error(error);
    }
  }, [isPlaying, setIsPlaying]);

  const stopPlayback = useCallback(() => void stopMusic(), []);

  // Embed MPV on mount
  useEffect(() => {
    invoke('embed_mpv').catch(console.error);
  }, []);

  // A new song starts from the beginning, with no resume point left over from the previous one
  // biome-ignore lint/correctness/useExhaustiveDependencies: the song id is the trigger
  useEffect(() => {
    pendingResumeRef.current = null;
    lastPlayingPositionRef.current = 0;
  }, [currentSong?.id]);

  // Load the current song whenever it changes, or when the same song is re-selected.
  // playbackVersion acts as a monotonic reload trigger so the effect re-fires even when
  // currentSong is the same object reference (e.g. single-song REPEAT_ALL queue wraps around).
  // biome-ignore lint/correctness/useExhaustiveDependencies: playbackVersion is an intentional reload trigger, not a value consumed inside the callback
  useEffect(() => {
    void loadCurrentSong();
  }, [loadCurrentSong, playbackVersion]);

  // Poll playback status while a song is active
  useEffect(() => {
    if (!currentSong || !isShown) {
      return;
    }

    const interval = window.setInterval(() => {
      void getActivePlaybackStatus()
        .then(processPlaybackStatus)
        .catch((error) => {
          console.error('Music playback health check failed:', error);
        });
    }, 500);

    return () => {
      window.clearInterval(interval);
    };
  }, [currentSong, getActivePlaybackStatus, isShown, processPlaybackStatus]);

  return {
    isAtmosActive: isAtmosEnabled && !!currentSong?.atmosFileSrc,
    isAtmosAvailable: !!currentSong?.atmosFileSrc,
    togglePlayPause,
    stopPlayback,
    toggleAtmos,
    getActivePlaybackPosition,
    getActivePlaybackDuration,
    setActivePlaybackPosition,
  };
}
