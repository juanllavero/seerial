import { getSignedVideoStreamUrlPassthrough } from '@seerial/api';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import DetailsBackgroundAudioPlayer from '@/shared/components/details/details-background-audio-player';
import DetailsBackgroundVideoPlayer from '@/shared/components/details/details-background-video-player';
import { HOME_TRANSITION } from '@/shared/transitions/home-to-details';

type PlaybackMode = 'none' | 'audio' | 'video';

/** The theme music waits for the page to be in place: starting mpv while it moves makes it stutter. */
const MUSIC_START_DELAY_MS = HOME_TRANSITION.totalMs;
/** A theme video starts later still, once the page has been seen. */
const VIDEO_START_DELAY_MS = MUSIC_START_DELAY_MS + 2000;

/** True once `active` has lasted `ms`, and from then on. */
function useStartDelay(ms: number, active: boolean): boolean {
  const [isDue, setIsDue] = useState(false);

  useEffect(() => {
    if (!active || isDue) return;
    const timer = window.setTimeout(() => setIsDue(true), ms);
    return () => window.clearTimeout(timer);
  }, [ms, active, isDue]);

  return isDue;
}

function normalizeLocalIds(localIds: Array<string | null | undefined>): string[] {
  return Array.from(new Set(localIds.filter((value): value is string => Boolean(value))));
}

/** Index of the first candidate with a theme video, -1 when none has one. */
async function findThemeVideoIndex(localIds: string[]): Promise<number> {
  for (const [index, localId] of localIds.entries()) {
    try {
      const signedUrl = await getSignedVideoStreamUrlPassthrough({
        filePath: 'none',
        localId,
        expiresIn: '10m',
      });
      if (signedUrl) return index;
    } catch {
      // No theme video for this candidate: try the next one
    }
  }
  return -1;
}

interface DetailsBackgroundPlaybackProps {
  audioLocalIds: Array<string | null | undefined>;
  videoLocalIds: Array<string | null | undefined>;
  /** The page is staying: nothing starts while it is being left. */
  active: boolean;
  onVideoVisibilityChange?: (isVisible: boolean) => void;
  /** Part of the screen width a wide theme video takes. */
  wideVideoScreenFraction?: number;
}

function DetailsBackgroundPlayback({
  audioLocalIds,
  videoLocalIds,
  active,
  onVideoVisibilityChange,
  wideVideoScreenFraction,
}: DetailsBackgroundPlaybackProps) {
  const canStartMusic = useStartDelay(MUSIC_START_DELAY_MS, active);
  const canStartVideo = useStartDelay(VIDEO_START_DELAY_MS, active);

  const audioCandidates = useMemo(() => normalizeLocalIds(audioLocalIds), [audioLocalIds]);
  const videoCandidates = useMemo(() => normalizeLocalIds(videoLocalIds), [videoLocalIds]);

  const audioCandidatesKey = audioCandidates.join('|');
  const videoCandidatesKey = videoCandidates.join('|');

  const [playbackState, setPlaybackState] = useState<{
    mode: PlaybackMode;
    audioIndex: number;
    videoIndex: number;
  }>({
    mode: 'none',
    audioIndex: 0,
    videoIndex: 0,
  });

  const { mode, audioIndex, videoIndex } = playbackState;

  // Picks what to play for new candidates (e.g. another season). Whether a theme video exists is
  // asked first, without touching what plays: switching to the video player to find out unmounted
  // the theme music and restarted it on every season change, even when it was the same song.
  useEffect(() => {
    let cancelled = false;

    void findThemeVideoIndex(videoCandidatesKey ? videoCandidatesKey.split('|') : []).then(
      (videoIndex) => {
        if (cancelled) return;
        if (videoIndex !== -1) {
          setPlaybackState({ mode: 'video', videoIndex, audioIndex: 0 });
          return;
        }
        // Same audio player instance when it was already playing: it keeps the song if unchanged
        setPlaybackState({
          mode: audioCandidatesKey ? 'audio' : 'none',
          audioIndex: 0,
          videoIndex: 0,
        });
      },
    );

    return () => {
      cancelled = true;
    };
  }, [audioCandidatesKey, videoCandidatesKey]);

  const handleVideoUnavailable = useCallback(() => {
    onVideoVisibilityChange?.(false);

    setPlaybackState((currentState) => {
      if (currentState.videoIndex + 1 < videoCandidates.length) {
        return {
          ...currentState,
          videoIndex: currentState.videoIndex + 1,
        };
      }

      if (audioCandidates.length > 0) {
        return {
          ...currentState,
          audioIndex: 0,
          mode: 'audio',
        };
      }

      return {
        ...currentState,
        mode: 'none',
      };
    });
  }, [audioCandidates.length, onVideoVisibilityChange, videoCandidates.length]);

  const handleAudioUnavailable = useCallback(() => {
    setPlaybackState((currentState) => {
      if (currentState.audioIndex + 1 < audioCandidates.length) {
        return {
          ...currentState,
          audioIndex: currentState.audioIndex + 1,
        };
      }

      return {
        ...currentState,
        mode: 'none',
      };
    });
  }, [audioCandidates.length]);

  const handleVideoEnded = useCallback(() => {
    onVideoVisibilityChange?.(false);
    setPlaybackState((currentState) => ({
      ...currentState,
      mode: 'none',
    }));
  }, [onVideoVisibilityChange]);

  const activeAudioLocalId = audioCandidates[audioIndex];
  const activeVideoLocalId = videoCandidates[videoIndex];

  if (mode === 'video' && activeVideoLocalId && canStartVideo) {
    return (
      <DetailsBackgroundVideoPlayer
        localId={activeVideoLocalId}
        wideScreenFraction={wideVideoScreenFraction}
        onEnded={handleVideoEnded}
        onUnavailable={handleVideoUnavailable}
        onVisibilityChange={onVideoVisibilityChange}
      />
    );
  }

  if (mode === 'audio' && activeAudioLocalId && canStartMusic) {
    return (
      <DetailsBackgroundAudioPlayer
        localId={activeAudioLocalId}
        onUnavailable={handleAudioUnavailable}
      />
    );
  }

  return null;
}

export default memo(DetailsBackgroundPlayback);
