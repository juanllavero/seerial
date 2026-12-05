import {
  closeVideoPlaybackSession,
  createVideoPlaybackSession,
  getSignedVideoStreamUrlPassthrough,
  type VideoPlaybackMode,
} from '@seerial/api';
import type { Video } from '@seerial/domain';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useSettingsStore } from '@/shared/stores/settings.store';
import { unsupportedReceiverCodecs } from '@/shared/utils/receiver-formats';
import {
  createPlaybackMonitor,
  type DeliveryConstraints,
  nextDelivery,
  type PlaybackProblem,
} from '../utils/adaptive-playback';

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
  /** HTTP status of the last session the server refused */
  const refusedRef = useRef<number | undefined>(undefined);
  /** Delivery in use before the last downgrade, to go back to it if the server refuses */
  const previousRef = useRef<{ constraints: DeliveryConstraints; mode: VideoPlaybackMode }>(null);
  const closedRef = useRef(false);
  const monitor = useMemo(() => createPlaybackMonitor(), []);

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
      !!codec &&
      excludedAudio.includes(codec.toLowerCase()),
    [directPlay, excludedAudio],
  );

  const openRef = useRef<(video: Video) => Promise<string>>(async () => '');

  /** URL to hand to the player. */
  const open = useCallback(
    async (video: Video): Promise<string> => {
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

      // Only to convert the audio: if that fails, the file can still be played
      const onlyAudio = !constraintsRef.current.minimumMode;
      if (onlyAudio && !needsConversion(audioCodecRef.current)) return openFile();

      try {
        const session = await createVideoPlaybackSession({
          videoId: video.id,
          audioTrack: audioTrackRef.current,
          replaces: sessionIdRef.current ?? undefined,
          excludedAudioCodecs: directPlay ? undefined : excludedAudio,
          ...constraintsRef.current,
        });
        modeRef.current = session.mode;
        sessionIdRef.current = session.sessionId;
        previousRef.current = null;
        // Asking again would only get the same answer
        if (onlyAudio && session.mode === 'direct') conversionFailedRef.current = true;
        // The player was left while the server prepared the session
        if (closedRef.current) close();
        return `${serverUrl}${session.url}`;
      } catch (error) {
        if (onlyAudio) {
          console.error('The server could not convert the audio', error);
          conversionFailedRef.current = true;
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
    [serverUrl, close, needsConversion, directPlay, excludedAudio],
  );

  openRef.current = open;

  /** Moves to a lighter delivery. False when there is none, or only direct play is wanted. */
  const downgrade = useCallback(
    (problem: PlaybackProblem, measuredKbps?: number): boolean => {
      // Once refused, the server is not asked again for this video
      if (directPlay || refusedRef.current) return false;
      const next = nextDelivery(constraintsRef.current, modeRef.current, problem, measuredKbps);
      if (!next) return false;
      console.info('Switching playback delivery', problem, measuredKbps, next);
      previousRef.current = { constraints: constraintsRef.current, mode: modeRef.current };
      constraintsRef.current = next;
      // The mode asked for, until the server says which one it uses
      modeRef.current = next.minimumMode ?? 'direct';
      return true;
    },
    [directPlay],
  );

  return useMemo(
    () => ({
      directPlay,
      open,
      downgrade,
      monitor,
      sessionIdRef,
      audioTrackRef,
      audioCodecRef,
      needsConversion,
      refusedRef,
    }),
    [directPlay, open, downgrade, monitor, needsConversion],
  );
}

export type PlaybackDelivery = ReturnType<typeof usePlaybackDelivery>;
