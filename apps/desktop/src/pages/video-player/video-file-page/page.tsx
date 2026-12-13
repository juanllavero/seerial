import { getSignedVideoStreamUrlPassthrough, useGetMusicExtraPlaybackInfo } from '@seerial/api';
import type { PlayBackInfo, Video } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { memo, useCallback, useEffect, useReducer, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { VideoPlayer } from '@/features/video-player';
import { useMpvPlayer } from '@/features/video-player/hooks/use-mpv-player';
import { useTrackSelection } from '@/features/video-player/hooks/use-track-selection';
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

function VideoPlayerFilePage() {
  const [searchParams] = useSearchParams();
  const filePath = searchParams.get('path') ?? '';
  // What the file is an extra of: one of the three
  const collectionId = searchParams.get('collectionId') ?? undefined;
  const albumId = searchParams.get('albumId') ?? undefined;
  const playlistId = searchParams.get('playlistId') ?? undefined;
  const title = searchParams.get('title') ?? filePath.split(/[\\/]/).pop() ?? '';
  const subtitle = searchParams.get('subtitle') ?? undefined;
  const year = searchParams.get('year') ?? undefined;

  const navigate = useNavigate();
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');

  useAppSettingsMpv();

  const mpv = useMpvPlayer();
  const { data: playBackInfo } = useGetMusicExtraPlaybackInfo<PlayBackInfo>(
    { collectionId, albumId, playlistId },
    filePath,
    { enabled: !!(collectionId || albumId || playlistId) && !!filePath && !!serverUrl },
  );
  const video = {
    ...buildMinimalVideo(filePath, title),
    audioTracks: playBackInfo?.mediaInfoData?.audioTracks,
    subtitleTracks: playBackInfo?.mediaInfoData?.subtitleTracks,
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
    playBackInfo,
    { filePath, collectionId, albumId, playlistId },
  );

  const lastKnownPositionRef = useRef(0);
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
        const url = await getSignedVideoStreamUrlPassthrough({
          filePath,
          collectionId,
          albumId,
          playlistId,
          expiresIn: '2m',
        });
        // The server answers with an empty URL when the file is unknown or not accessible
        if (!url) throw new Error('The server did not provide a stream URL for this file');
        await preparePlaybackHold();
        const [_, ready] = await Promise.all([
          mpv.loadUrl(`${serverUrl}${url}`),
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
    [filePath, collectionId, albumId, playlistId, serverUrl, mpv.loadUrl, mpv.setPosition, mpv.waitForReady],
  );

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

      const buffering = playbackStatus.pausedForCache || playbackStatus.seeking;
      dispatchPlayerViewState({ isPlaybackBuffering: buffering });
    } catch (error) {
      console.error('Playback health check failed:', error);
      dispatchPlayerViewState({ isPlaybackBuffering: false });
      await attemptPlaybackRecovery();
    } finally {
      healthCheckInFlightRef.current = false;
    }
  }, [attemptPlaybackRecovery, mpv.getPlaybackStatus]);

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
        subtitle={errorMode === 'playback' ? 'Playback interrupted' : 'Unable to start playback'}
        title="Video could not be loaded"
        description={
          errorMode === 'playback'
            ? 'Playback failed while the video was running. We tried to recover your session and could not continue streaming.'
            : 'We could not load this video in time. Please check your connection or try again.'
        }
        secondaryAction={{
          label: 'Go back',
          onPress: handleGoBack,
        }}
        primaryAction={{
          label: 'Retry',
          onPress: handleRetry,
        }}
      />

      {!!videoLoaded && !isRecoveringPlaybackError && (
        <VideoPlayer
          video={video}
          fileInfo={{ subtitle, info: year }}
          trackSelection={trackSelection}
          onSeekCommitted={handleSeekCommitted}
        />
      )}
    </>
  );
}

export default memo(VideoPlayerFilePage);
