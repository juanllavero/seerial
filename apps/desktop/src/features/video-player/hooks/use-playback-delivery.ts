import {
  closeVideoPlaybackSession,
  createVideoPlaybackSession,
  getSignedVideoStreamUrlPassthrough,
  measureConnectionSpeed,
  setVideoSessionQuality,
  type VideoPlaybackMode,
} from '@seerial/api';
import type { AudioTrack, Video } from '@seerial/domain';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { downloadedVideo } from '@/features/downloads/catalog';
import { useConnectivityStore } from '@/features/downloads/connectivity-store';
import { useSettingsStore } from '@/shared/stores/settings.store';
import { unsupportedReceiverCodecs } from '@/shared/utils/receiver-formats';
import {
  bitrateForSpeed,
  createPlaybackMonitor,
  type DeliveryConstraints,
  nextDelivery,
  type PlaybackProblem,
} from '../utils/adaptive-playback';
import { createQualityController } from '../utils/quality-controller';
import type { MpvPlaybackStatus } from './use-mpv-player';

/** How long opening waits to know which audio track will be played */
const AUDIO_CHOICE_TIMEOUT_MS = 5000;
const PROBE_DURATION_MS = 2000;

/**
 * How the video being played reaches the player: the original file or, with Direct Play off, a
 * stream the server converts. It lasts as long as the video: the next one starts direct again.
 */
export function usePlaybackDelivery(serverUrl: string) {
  const directPlay = useSettingsStore((state) => state.settings.directPlay);
  const exclusiveAudio = useSettingsStore((state) => state.settings.exclusiveAudio);
  const receiverFormats = useSettingsStore((state) => state.settings.receiverFormats);
  // Without passthrough the player decodes everything itself
  const excludedAudio = useMemo(
    () => (exclusiveAudio ? unsupportedReceiverCodecs(receiverFormats) : []),
    [exclusiveAudio, receiverFormats],
  );
  const constraintsRef = useRef<DeliveryConstraints>({});
  const modeRef = useRef<VideoPlaybackMode>('direct');
  const sessionIdRef = useRef<string | null>(null);
  /** ffprobe index of the audio chosen by the user: a converted stream only carries one */
  const audioTrackRef = useRef<number | undefined>(undefined);
  const audioCodecRef = useRef<string | undefined>(undefined);
  /** The server could not convert the audio: play the file, the player decodes it */
  const conversionFailedRef = useRef(false);
  /** The server refused to adapt the video: not asked again before something fails */
  const unavailableRef = useRef(false);
  /** HTTP status of the last session the server refused */
  const refusedRef = useRef<number | undefined>(undefined);
  /** Delivery in use before the last downgrade, to go back to it if the server refuses */
  const previousRef = useRef<{ constraints: DeliveryConstraints; mode: VideoPlaybackMode }>(null);
  const closedRef = useRef(false);
  /** Playing a downloaded file */
  const localRef = useRef(false);
  /** kbps of what is being sent */
  const deliveredRef = useRef<number | undefined>(undefined);
  /** The connection has to be measured (again) before the next stream */
  const measureRef = useRef(true);
  const audioChoice = useMemo(() => {
    let resolve = () => {};
    const promise = new Promise<void>((done) => {
      resolve = done;
    });
    return { promise, resolve };
  }, []);

  /** The audio track that is going to be played. */
  const setAudio = useCallback(
    (track: AudioTrack | null) => {
      audioTrackRef.current = track?.id;
      audioCodecRef.current = track?.codec;
      audioChoice.resolve();
    },
    [audioChoice],
  );

  /** Fits the bitrate to the connection, before the first stream and after stalling. */
  const measure = useCallback(async () => {
    if (!measureRef.current) return;
    measureRef.current = false;
    const speed = await measureConnectionSpeed();
    if (!speed) return;
    const { maxBitrate = Number.POSITIVE_INFINITY } = constraintsRef.current;
    const measured = Math.min(maxBitrate, bitrateForSpeed(speed));
    console.info('Connection speed (kbps)', speed, 'asking for at most', measured);
    constraintsRef.current = { ...constraintsRef.current, maxBitrate: measured };
  }, []);
  const monitor = useMemo(() => createPlaybackMonitor(), []);
  const quality = useMemo(() => createQualityController(), []);
  /** kbps of the original file */
  const originalRef = useRef<number | undefined>(undefined);
  const adjustingRef = useRef(false);
  const loweringRef = useRef(false);

  const close = useCallback(() => {
    const sessionId = sessionIdRef.current;
    sessionIdRef.current = null;
    if (sessionId) void closeVideoPlaybackSession(sessionId).catch(console.error);
  }, []);

  useEffect(() => {
    closedRef.current = false;
    return () => {
      closedRef.current = true;
      close();
    };
  }, [close]);

  /** The receiver cannot decode this audio and the server may convert it. */
  const needsConversion = useCallback(
    (codec: string | undefined): boolean =>
      !directPlay &&
      !conversionFailedRef.current &&
      !localRef.current &&
      !!codec &&
      excludedAudio.includes(codec.toLowerCase()),
    [directPlay, excludedAudio],
  );

  const openRef = useRef<(video: Video) => Promise<string>>(async () => '');

  /** URL to hand to the player. */
  const open = useCallback(
    async (video: Video): Promise<string> => {
      // The downloaded file, with or without connection
      const downloaded = downloadedVideo(video.id)?.path;
      localRef.current =
        !!downloaded && (await invoke<boolean>('downloads_file_exists', { path: downloaded }));
      if (downloaded && localRef.current) {
        modeRef.current = 'direct';
        close();
        return downloaded;
      }
      if (useConnectivityStore.getState().offline) throw new Error('Not downloaded');

      const openFile = async (): Promise<string> => {
        modeRef.current = 'direct';
        close();
        const url = await getSignedVideoStreamUrlPassthrough({
          filePath: video.fileSrc,
          expiresIn: '2m',
        });
        // The server answers with an empty URL when the file is unknown or not accessible
        if (!url) throw new Error('The server did not provide a stream URL for this video');
        return `${serverUrl}${url}`;
      };

      if (directPlay) return openFile();

      // The server picks the delivery: it needs the speed and the audio that will be played
      await Promise.all([
        measure(),
        Promise.race([
          audioChoice.promise,
          new Promise((done) => setTimeout(done, AUDIO_CHOICE_TIMEOUT_MS)),
        ]),
      ]);
      // Nothing has failed yet: if the server cannot help, the file can still be played
      const optional = !constraintsRef.current.minimumMode;
      if (optional && unavailableRef.current) return openFile();

      try {
        const session = await createVideoPlaybackSession({
          videoId: video.id,
          audioTrack: audioTrackRef.current,
          replaces: sessionIdRef.current ?? undefined,
          excludedAudioCodecs: excludedAudio,
          ...constraintsRef.current,
        });
        modeRef.current = session.mode;
        sessionIdRef.current = session.sessionId;
        previousRef.current = null;
        deliveredRef.current = session.bitrate || undefined;
        originalRef.current = session.sourceBitrate || undefined;
        // Asking again would only get the same answer
        if (session.mode === 'direct' && needsConversion(audioCodecRef.current)) {
          conversionFailedRef.current = true;
        }
        // The player was left while the server prepared the session
        if (closedRef.current) close();
        return `${serverUrl}${session.url}`;
      } catch (error) {
        if (optional) {
          console.error('The server could not adapt the video', error);
          unavailableRef.current = true;
          conversionFailedRef.current = true;
          if ((error as { response?: { status?: number } }).response?.status === 403) {
            refusedRef.current = 403;
          }
          return openFile();
        }
        const status = (error as { response?: { status?: number } }).response?.status;
        const previous = previousRef.current;
        // Not allowed or server busy: keep playing as before instead of stopping
        if ((status !== 403 && status !== 429) || !previous) throw error;
        refusedRef.current = status;
        previousRef.current = null;
        constraintsRef.current = previous.constraints;
        modeRef.current = previous.mode;
        return openRef.current(video);
      }
    },
    [serverUrl, close, needsConversion, directPlay, excludedAudio, measure, audioChoice],
  );

  openRef.current = open;

  /** Moves to a lighter delivery. False when there is none, or only direct play is wanted. */
  const downgrade = useCallback(
    (problem: PlaybackProblem): boolean => {
      // Once refused, the server is not asked again for this video
      if (directPlay || refusedRef.current || localRef.current) return false;
      const next = nextDelivery(
        constraintsRef.current,
        modeRef.current,
        problem,
        deliveredRef.current,
      );
      if (!next) return false;
      console.info('Switching playback delivery', problem, next);
      if (problem === 'bandwidth') {
        measureRef.current = true;
        quality.lowered();
      }
      previousRef.current = { constraints: constraintsRef.current, mode: modeRef.current };
      constraintsRef.current = next;
      // The mode asked for, until the server says which one it uses
      modeRef.current = next.minimumMode ?? 'direct';
      return true;
    },
    [directPlay, quality],
  );

  /** Changes the quality of the running transcode: the player does not reload. */
  const setQuality = useCallback(
    async (maxBitrate: number) => {
      const sessionId = sessionIdRef.current;
      if (!sessionId) return;
      const bitrate = await setVideoSessionQuality(sessionId, maxBitrate);
      if (sessionIdRef.current !== sessionId) return;
      if (bitrate === deliveredRef.current && maxBitrate > bitrate) quality.capped();
      console.info('Playback quality (kbps)', deliveredRef.current, '->', bitrate);
      constraintsRef.current = { ...constraintsRef.current, maxBitrate };
      deliveredRef.current = bitrate || undefined;
    },
    [quality],
  );

  /**
   * Lowers a transcode that does not keep up, without reloading. False when it cannot be done like
   * that (not a transcode, or already at the minimum).
   */
  const lower = useCallback(async (): Promise<boolean> => {
    if (directPlay || modeRef.current !== 'transcode' || !sessionIdRef.current) return false;
    const next = nextDelivery(
      constraintsRef.current,
      'transcode',
      'bandwidth',
      deliveredRef.current,
    );
    if (!next?.maxBitrate) return false;
    // The stall and the buffer detectors may notice the same problem
    if (loweringRef.current) return true;
    loweringRef.current = true;
    quality.lowered();
    monitor.settle();
    try {
      await setQuality(next.maxBitrate);
      return true;
    } catch (error) {
      console.error('Could not lower the quality', error);
      return false;
    } finally {
      loweringRef.current = false;
    }
  }, [directPlay, setQuality, quality, monitor]);

  /**
   * Watches a transcode while it plays (one call per second) and raises or lowers it. Resolves with
   * true when the player has to load again, to go back to the original quality.
   */
  const supervise = useCallback(
    async (status: MpvPlaybackStatus): Promise<boolean> => {
      if (directPlay || adjustingRef.current || modeRef.current !== 'transcode') return false;
      const action = quality.check(status);
      if (!action) return false;

      adjustingRef.current = true;
      try {
        if (action === 'lower') {
          await lower();
          return false;
        }
        const sessionId = sessionIdRef.current;
        const speed = await measureConnectionSpeed(PROBE_DURATION_MS);
        const delivered = deliveredRef.current;
        if (closedRef.current || sessionIdRef.current !== sessionId || !delivered) return false;

        // A lower resolution asked for because of the device stays
        const original = constraintsRef.current.maxHeight ? undefined : originalRef.current;
        const step = quality.measured(speed, delivered, original);
        if (step?.type === 'raise') await setQuality(step.maxBitrate);
        if (step?.type !== 'original') return false;
        constraintsRef.current = { maxBitrate: step.maxBitrate };
        return true;
      } catch (error) {
        console.error('Could not adjust the quality', error);
        return false;
      } finally {
        adjustingRef.current = false;
      }
    },
    [directPlay, lower, setQuality, quality],
  );

  /** A load or a seek: what is buffered says nothing for a while. */
  const settle = useCallback(() => {
    monitor.settle();
    quality.settle();
  }, [monitor, quality]);

  const reset = useCallback(() => {
    monitor.reset();
    quality.settle();
  }, [monitor, quality]);

  return useMemo(
    () => ({
      directPlay,
      open,
      downgrade,
      monitor,
      lower,
      supervise,
      settle,
      reset,
      sessionIdRef,
      setAudio,
      needsConversion,
      refusedRef,
    }),
    [
      directPlay,
      open,
      downgrade,
      monitor,
      lower,
      supervise,
      settle,
      reset,
      needsConversion,
      setAudio,
    ],
  );
}

export type PlaybackDelivery = ReturnType<typeof usePlaybackDelivery>;
