import {
  getMusicVideoVolumeGain,
  getSignedVideoStreamUrlPassthrough,
  useGetMusicExtraPlaybackInfo,
  useGetVideo,
} from '@seerial/api';
import type { PlayBackInfo, Video } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { memo, useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import { useLiveQueueStore } from '@/features/details/shared/live-queue.store';
import { getExtraPlayerPath } from '@/features/details/shared/play-extra';
import { VideoPlayer } from '@/features/video-player';
import { useMpvPlayer } from '@/features/video-player/hooks/use-mpv-player';
import { useTrackSelection } from '@/features/video-player/hooks/use-track-selection';
import type { QueueEntry, VideoQueue } from '@/features/video-player/hooks/use-video-queue';
import {
  type PlaybackSegment,
  setPlaybackSegment,
} from '@/features/video-player/utils/playback-segment';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import {
  resetAppShellBackground,
  setAppShellBackground,
  waitForMpvCommands,
} from '@/shared/components/details/details-background-mpv';
import Loading from '@/shared/components/loading';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { useLingering } from '@/shared/hooks/use-lingering';
import { leavePlayer } from '@/shared/transitions/screen-cover';
import { playAfterDelay, preparePlaybackHold } from '@/shared/utils/playback-delay';
import { useAppSettingsMpv } from '../../../features/video-player/hooks/use-app-settings-mpv';

const LOAD_TIMEOUT_MS = 45000;
const PLAYER_HEALTH_POLL_INTERVAL_MS = 1000;

type PlayerErrorMode = 'load' | 'playback';

interface PlayerViewState {
  videoLoaded: boolean;
  showInitialLoadingBackdrop: boolean;
  isErrorDialogOpen: boolean;
  errorMode: PlayerErrorMode;
  isRecoveringPlaybackError: boolean;
  isPlayerLoading: boolean;
  isPlaybackBuffering: boolean;
}

type PlayerViewAction = Partial<PlayerViewState>;

const INITIAL_PLAYER_VIEW_STATE: PlayerViewState = {
  videoLoaded: false,
  showInitialLoadingBackdrop: true,
  isErrorDialogOpen: false,
  errorMode: 'load',
  isRecoveringPlaybackError: false,
  isPlayerLoading: true,
  isPlaybackBuffering: false,
};

function playerViewReducer(state: PlayerViewState, action: PlayerViewAction): PlayerViewState {
  return { ...state, ...action };
}

function buildMinimalVideo(filePath: string, title: string): Video {
  return {
    id: '',
    title,
    fileSrc: filePath,
    hash: '',
    runtime: 0,
    imgSrc: '',
    imgUrls: [],
    continueWatching: [],
    watchLists: [],
  };
}

async function getVolumeGain(file: {
  filePath: string;
  collectionId?: string;
  albumId?: string;
  playlistId?: string;
}): Promise<number | null> {
  if (!file.collectionId && !file.albumId && !file.playlistId) return null;
  // Without it the video still plays, only at its own volume
  return getMusicVideoVolumeGain(file).catch(() => null);
}

function VideoPlayerFilePage() {
  const [searchParams] = useSearchParams();
  const filePath = searchParams.get('path') ?? '';
  // What the file is an extra of: one of the three
  const collectionId = searchParams.get('collectionId') ?? undefined;
  const albumId = searchParams.get('albumId') ?? undefined;
  const playlistId = searchParams.get('playlistId') ?? undefined;
  const title = searchParams.get('title') ?? filePath.split(/[\\/]/).pop() ?? '';
  const subtitle = searchParams.get('subtitle') ?? undefined;
  // Set when the file is the video of a movie: its audio and subtitle choice is the one to play
  const movieVideoId = searchParams.get('videoId') ?? undefined;
  const year = searchParams.get('year') ?? undefined;
  // A chapter of a longer video (a concert): only that part plays, as if it were the whole video
  const start = Number(searchParams.get('start'));
  const end = Number(searchParams.get('end'));
  const segment = useMemo<PlaybackSegment | null>(
    () => (end > start ? { start, end } : null),
    [start, end],
  );
  // The live versions of a song queued to go from one to another
  const isLive = searchParams.get('live') === '1';
  const liveQueue = useLiveQueueStore();

  const navigate = useNavigate();
  const { t } = useTranslation();
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');

  useAppSettingsMpv();

  const mpv = useMpvPlayer();
  const { data: playBackInfo } = useGetMusicExtraPlaybackInfo<PlayBackInfo>(
    { collectionId, albumId, playlistId },
    filePath,
    { enabled: !!(collectionId || albumId || playlistId) && !!filePath && !!serverUrl },
  );
  const { data: movieVideo, isError: movieVideoFailed } = useGetVideo<Video>(movieVideoId ?? '', {
    enabled: !!movieVideoId && serverUrl !== '',
  });
  // The default tracks are decided once: the choice of the movie has to be known by then
  const isMovieChoiceKnown = !movieVideoId || !!movieVideo || movieVideoFailed;
  const video = {
    ...buildMinimalVideo(filePath, title),
    audioTracks: playBackInfo?.mediaInfoData?.audioTracks,
    subtitleTracks: playBackInfo?.mediaInfoData?.subtitleTracks,
    selectedAudioTrack: movieVideo?.selectedAudioTrack,
    selectedSubtitleTrack: movieVideo?.selectedSubtitleTrack,
  };

  const [playerViewState, dispatchPlayerViewState] = useReducer(
    playerViewReducer,
    INITIAL_PLAYER_VIEW_STATE,
  );
  const {
    videoLoaded,
    showInitialLoadingBackdrop,
    isErrorDialogOpen,
    errorMode,
    isRecoveringPlaybackError,
    isPlayerLoading,
    isPlaybackBuffering,
  } = playerViewState;
  const trackSelection = useTrackSelection(
    video,
    videoLoaded,
    undefined,
    undefined,
    isMovieChoiceKnown ? playBackInfo : undefined,
    { filePath, collectionId, albumId, playlistId },
  );

  const lastKnownPositionRef = useRef(0);
  // Set once playback was handed over to another version: nothing may touch mpv any more
  const leavingRef = useRef(false);
  const completedFirstLoadAttemptRef = useRef(false);
  const healthCheckInFlightRef = useRef(false);
  const playbackRecoveryInFlightRef = useRef(false);

  useKeyboardBack({
    enabled: !videoLoaded && !isErrorDialogOpen,
    preAction: () => {
      void mpv.stop();
      void mpv.embedMpv();
    },
  });

  const loadVideo = useCallback(
    async (resumeAt = 0): Promise<boolean> => {
      dispatchPlayerViewState({ isPlayerLoading: true, isPlaybackBuffering: false });

      try {
        const file = { filePath, collectionId, albumId, playlistId };
        const [url, gainDb] = await Promise.all([
          getSignedVideoStreamUrlPassthrough({ ...file, expiresIn: '2m' }),
          getVolumeGain(file),
        ]);
        // The server answers with an empty URL when the file is unknown or not accessible
        if (!url) throw new Error('The server did not provide a stream URL for this file');
        await preparePlaybackHold();
        const [_, ready] = await Promise.all([
          mpv.loadUrl(`${serverUrl}${url}`, gainDb),
          mpv.waitForReady(LOAD_TIMEOUT_MS),
        ]);
        if (!ready) {
          throw new Error('Timed out waiting for video to become ready');
        }

        if (resumeAt > 0) {
          await mpv.setPosition(resumeAt);
        }

        // A previous EOF/error leaves mpv paused (keep-open): a (re)load must always start playing
        void playAfterDelay().catch(console.error);

        lastKnownPositionRef.current = resumeAt;
        dispatchPlayerViewState({
          videoLoaded: true,
          isPlayerLoading: false,
          isErrorDialogOpen: false,
          isRecoveringPlaybackError: false,
        });
        return true;
      } catch (e) {
        console.error(e);
        dispatchPlayerViewState({ isPlayerLoading: false, videoLoaded: false });
        return false;
      } finally {
        if (!completedFirstLoadAttemptRef.current) {
          completedFirstLoadAttemptRef.current = true;
          dispatchPlayerViewState({ showInitialLoadingBackdrop: false });
        }
      }
    },
    [
      filePath,
      collectionId,
      albumId,
      playlistId,
      serverUrl,
      mpv.loadUrl,
      mpv.setPosition,
      mpv.waitForReady,
    ],
  );

  // Before the load: mpv starts where the part does
  useEffect(() => {
    setPlaybackSegment(segment);
    return () => setPlaybackSegment(null);
  }, [segment]);

  useEffect(() => {
    void mpv.embedMpv();
  }, [mpv.embedMpv]);

  useEffect(() => {
    setAppShellBackground('transparent');

    return () => {
      resetAppShellBackground();
    };
  }, []);

  useEffect(() => {
    if (!filePath || !serverUrl) {
      return;
    }

    let cancelled = false;

    const loadInitialVideo = async () => {
      dispatchPlayerViewState({ videoLoaded: false });
      // The theme music of the page we come from may still be fading out and stopping mpv
      await waitForMpvCommands();
      if (cancelled) return;
      const loaded = await loadVideo();

      if (cancelled || loaded) {
        return;
      }

      dispatchPlayerViewState({ errorMode: 'load', isErrorDialogOpen: true });
    };

    void loadInitialVideo();

    return () => {
      cancelled = true;
    };
  }, [filePath, serverUrl, loadVideo]);

  const attemptPlaybackRecovery = useCallback(async () => {
    playbackRecoveryInFlightRef.current = true;
    dispatchPlayerViewState({
      isRecoveringPlaybackError: true,
      isPlayerLoading: true,
      videoLoaded: false,
    });

    const recovered = await loadVideo(lastKnownPositionRef.current);

    playbackRecoveryInFlightRef.current = false;

    if (!recovered) {
      dispatchPlayerViewState({
        errorMode: 'playback',
        isRecoveringPlaybackError: false,
        isPlaybackBuffering: false,
        isErrorDialogOpen: true,
      });
    }
  }, [loadVideo]);

  const pollPlaybackHealth = useCallback(async () => {
    if (healthCheckInFlightRef.current || playbackRecoveryInFlightRef.current) {
      return;
    }

    healthCheckInFlightRef.current = true;

    try {
      const playbackStatus = await mpv.getPlaybackStatus();
      const currentPosition = playbackStatus.position;

      if (
        typeof currentPosition === 'number' &&
        Number.isFinite(currentPosition) &&
        currentPosition >= 0
      ) {
        lastKnownPositionRef.current = currentPosition;
      }

      if (isLive && playbackStatus.eofReached && !leavingRef.current) {
        finishedRef.current();
        return;
      }

      const buffering = playbackStatus.pausedForCache || playbackStatus.seeking;
      dispatchPlayerViewState({ isPlaybackBuffering: buffering });
    } catch (error) {
      console.error('Playback health check failed:', error);
      dispatchPlayerViewState({ isPlaybackBuffering: false });
      await attemptPlaybackRecovery();
    } finally {
      healthCheckInFlightRef.current = false;
    }
  }, [attemptPlaybackRecovery, isLive, mpv.getPlaybackStatus]);

  useEffect(() => {
    if (!videoLoaded || isErrorDialogOpen) {
      return;
    }

    const interval = window.setInterval(() => {
      void pollPlaybackHealth();
    }, PLAYER_HEALTH_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
    };
  }, [videoLoaded, isErrorDialogOpen, pollPlaybackHealth]);

  useEffect(() => {
    return () => {
      void mpv.stop();
    };
  }, [mpv.stop]);

  const handleGoBack = useCallback(async () => {
    await mpv.stop();
    await mpv.embedMpv();
    await leavePlayer(() => navigate(-1));
  }, [navigate, mpv.embedMpv, mpv.stop]);

  const queue = useMemo<VideoQueue | undefined>(() => {
    if (!isLive || liveQueue.versions.length < 2) return undefined;
    return {
      kind: 'movie',
      index: liveQueue.index,
      entries: liveQueue.versions.map(
        (version, position): QueueEntry => ({
          video: buildMinimalVideo(version.src, version.title),
          title: version.subtitle || version.title,
          label: [version.subtitle ? version.title : '', version.year ?? '']
            .filter(Boolean)
            .join(' · '),
          remember: () => liveQueue.goTo(position),
        }),
      ),
    };
  }, [isLive, liveQueue.versions, liveQueue.index, liveQueue.goTo]);

  /** Plays another version exactly as if the player was left and opened again (see the video page) */
  const playVersion = useCallback(
    async (position: number) => {
      const version = liveQueue.versions[position];
      if (!version || leavingRef.current) return;
      leavingRef.current = true;
      dispatchPlayerViewState({
        videoLoaded: false,
        isPlayerLoading: true,
        isPlaybackBuffering: false,
      });
      await mpv.stop();
      await mpv.embedMpv();
      liveQueue.goTo(position);
      navigate(getExtraPlayerPath(version, liveQueue.owner, liveQueue.ownerTitle, { live: true }), {
        replace: true,
      });
    },
    [
      liveQueue.versions,
      liveQueue.owner,
      liveQueue.ownerTitle,
      liveQueue.goTo,
      navigate,
      mpv.stop,
      mpv.embedMpv,
    ],
  );

  const playNextVersion = useCallback(() => {
    if (queue && queue.index < queue.entries.length - 1) void playVersion(queue.index + 1);
  }, [queue, playVersion]);

  const playPreviousVersion = useCallback(() => {
    if (queue && queue.index > 0) void playVersion(queue.index - 1);
  }, [queue, playVersion]);

  const playQueueEntry = useCallback(
    (entry: QueueEntry) => {
      const position = queue?.entries.indexOf(entry) ?? -1;
      if (position !== -1) void playVersion(position);
    },
    [queue, playVersion],
  );

  // The end of a version goes straight to the next one, and the last one closes the player
  const finishedRef = useRef<() => void>(() => {});
  finishedRef.current = () => {
    if (!isLive || leavingRef.current) return;
    if (queue && queue.index < queue.entries.length - 1) {
      playNextVersion();
      return;
    }
    leavingRef.current = true;
    void handleGoBack();
  };

  const handleRetry = useCallback(async () => {
    dispatchPlayerViewState({
      isErrorDialogOpen: false,
      videoLoaded: false,
      isPlayerLoading: true,
      isPlaybackBuffering: false,
    });

    const retryPosition = errorMode === 'playback' ? lastKnownPositionRef.current : 0;
    const loaded = await loadVideo(retryPosition);

    if (!loaded) {
      dispatchPlayerViewState({ isErrorDialogOpen: true });
      return;
    }

    dispatchPlayerViewState({ isRecoveringPlaybackError: false });
  }, [errorMode, loadVideo]);

  const handleSeekCommitted = useCallback((position: number) => {
    if (typeof position !== 'number' || !Number.isFinite(position) || position < 0) {
      return;
    }

    lastKnownPositionRef.current = position;
  }, []);

  const shouldShowLoadingOverlay =
    !isErrorDialogOpen && (isPlayerLoading || isPlaybackBuffering || !videoLoaded);
  // The black of the loading goes away with a fade when the video starts
  const isLoadingOverlayMounted = useLingering(!!shouldShowLoadingOverlay, 450);

  if (!filePath) {
    return <Loading />;
  }

  const shouldUseBlackLoadingBackdrop = !videoLoaded || showInitialLoadingBackdrop;

  return (
    <>
      {isLoadingOverlayMounted && (
        <div
          className={`fixed inset-0 z-90 flex items-center justify-center ${shouldUseBlackLoadingBackdrop && shouldShowLoadingOverlay ? 'bg-black' : 'pointer-events-none'} ${shouldUseBlackLoadingBackdrop ? 'bg-black' : 'bg-transparent'}`}
          // It fades away when the video starts, instead of being cut
          style={{
            opacity: shouldShowLoadingOverlay ? 1 : 0,
            transition: 'opacity 450ms ease-out',
          }}
        >
          <Loading />
        </div>
      )}

      <AppAlertDialog
        open={isErrorDialogOpen}
        subtitle={
          errorMode === 'playback' ? t('playbackErrorInterrupted') : t('playbackErrorNotStarted')
        }
        title={t('playbackErrorTitle')}
        description={
          errorMode === 'playback'
            ? t('playbackErrorInterruptedMessage')
            : t('playbackErrorNotStartedMessage')
        }
        secondaryAction={{
          label: t('errorGoBack'),
          onPress: handleGoBack,
        }}
        primaryAction={{
          label: t('playbackErrorRetry'),
          onPress: handleRetry,
        }}
      />

      {!!videoLoaded && !isRecoveringPlaybackError && (
        <VideoPlayer
          video={video}
          fileInfo={{ subtitle, info: year }}
          trackSelection={trackSelection}
          onSeekCommitted={handleSeekCommitted}
          queue={queue}
          onPlayNext={queue ? playNextVersion : undefined}
          onPlayPrevious={playPreviousVersion}
          onPlayQueueEntry={playQueueEntry}
        />
      )}
    </>
  );
}

/** Another file or part is another page: its player starts from scratch, as when opened from the app */
function VideoPlayerFileRoute() {
  const [searchParams] = useSearchParams();
  const key = `${searchParams.get('path')}|${searchParams.get('start')}|${searchParams.get('end')}`;
  return <VideoPlayerFilePage key={key} />;
}

export default memo(VideoPlayerFileRoute);
