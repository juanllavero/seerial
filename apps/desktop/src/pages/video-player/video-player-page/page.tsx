import { useGetVideo, useUpdateVideoWatchState } from '@seerial/api';
import type { Video } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useParams } from 'react-router';
import { downloadedVideo, useDownloadsStore } from '@/features/downloads/catalog';
import LocalScope from '@/features/downloads/components/local-scope';
import { isLocalScreen } from '@/features/downloads/scope';
import { VideoPlayer } from '@/features/video-player';
import { useMovieVideos } from '@/features/video-player/hooks/use-movie-videos';
import { useMpvPlayer } from '@/features/video-player/hooks/use-mpv-player';
import { useNextVideo } from '@/features/video-player/hooks/use-next-video';
import {
  type PlaybackDelivery,
  usePlaybackDelivery,
} from '@/features/video-player/hooks/use-playback-delivery';
import { useTrackSelection } from '@/features/video-player/hooks/use-track-selection';
import { type QueueEntry, useVideoQueue } from '@/features/video-player/hooks/use-video-queue';
import type { PlaybackProblem } from '@/features/video-player/utils/adaptive-playback';
import { resolveResumePosition } from '@/features/video-player/utils/resume-position';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import {
  resetAppShellBackground,
  setAppShellBackground,
  waitForMpvCommands,
} from '@/shared/components/details/details-background-mpv';
import Loading from '@/shared/components/loading';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { useLingering } from '@/shared/hooks/use-lingering';
import { useSettingsStore } from '@/shared/stores/settings.store';
import { leavePlayer } from '@/shared/transitions/screen-cover';
import { getVideoName } from '@/shared/utils/movie-videos';
import { playAfterDelay, preparePlaybackHold } from '@/shared/utils/playback-delay';
import { isGenuineEnd } from '@/shared/utils/playback-end';
import { useAppSettingsMpv } from '../../../features/video-player/hooks/use-app-settings-mpv';

/** A sleeping server disk can take a while to spin up: real failures are detected earlier. */
const LOAD_TIMEOUT_MS = 45000;
const PLAYER_HEALTH_POLL_INTERVAL_MS = 1000;
const MAX_PREMATURE_EOF_RETRIES = 3;
const RECOVERY_PROGRESS_SECONDS = 15;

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

function useVideoPlayerPageController({
  video,
  loadingVideo,
  serverUrl,
  currentUserId,
  navigate,
  fromStart,
  onPlaybackFinished,
  reapplyAppSettings,
  delivery,
}: {
  delivery: PlaybackDelivery;
  video?: Video;
  loadingVideo: boolean;
  serverUrl: string;
  currentUserId?: string;
  navigate: ReturnType<typeof useNavigate>;
  /** Ignore the saved progress. */
  fromStart: boolean;
  /** The video reached its real end (already marked as watched). */
  onPlaybackFinished?: () => void;
  /** Settings of the app for a freshly created mpv instance. */
  reapplyAppSettings: () => Promise<void>;
}) {
  const mpv = useMpvPlayer();
  const [playerViewState, setPlayerViewState] = useReducer(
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

  const lastKnownPositionRef = useRef(0);
  const completedFirstLoadAttemptRef = useRef(false);
  const healthCheckInFlightRef = useRef(false);
  const playbackRecoveryInFlightRef = useRef(false);
  const watchStateTrackedRef = useRef(false);
  const videoEndedTrackedRef = useRef(false);
  const currentVideoRef = useRef<Video | null>(null);
  const currentUserIdRef = useRef<string | undefined>(undefined);
  const lastSeekedAtRef = useRef(0);
  const prematureEofRetriesRef = useRef(0);
  // Last position seen while the video was actually playing (never the EOF jump of a failed seek)
  const lastPlayingPositionRef = useRef(0);
  const lastRecoveryPositionRef = useRef(0);
  // Set once playback was handed over to another video: nothing may touch mpv any more
  const leavingRef = useRef(false);
  // The user left the page: a fallback or a restart in progress must not load anything else
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);
  const onPlaybackFinishedRef = useRef(onPlaybackFinished);
  onPlaybackFinishedRef.current = onPlaybackFinished;
  // Through a ref: a settings change must not reload the video
  const reapplyAppSettingsRef = useRef(reapplyAppSettings);
  reapplyAppSettingsRef.current = reapplyAppSettings;

  const queryClient = useQueryClient();
  // Details and home show the progress: also runs after leaving the player
  const { mutate: updateWatchState } = useUpdateVideoWatchState({
    onSuccess: () => {
      for (const queryKey of [['series'], ['movies'], ['libraries'], ['continueWatching']]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });

  const getInitialPlaybackPosition = useCallback(
    (videoToPlay: Video) => {
      if (fromStart) return 0;
      const watchList = videoToPlay.watchLists?.find((list) => list.userId === currentUserId);
      return resolveResumePosition(watchList?.timeWatched, videoToPlay.runtime);
    },
    [currentUserId, fromStart],
  );

  const loadVideo = useCallback(
    async (videoToPlay: Video, resumeAt = 0): Promise<boolean> => {
      setPlayerViewState({ isPlayerLoading: true, isPlaybackBuffering: false });

      try {
        const url = await delivery.open(videoToPlay);
        await preparePlaybackHold();
        const [_, ready] = await Promise.all([mpv.loadUrl(url), mpv.waitForReady(LOAD_TIMEOUT_MS)]);
        if (!ready) {
          throw new Error('Timed out waiting for video to become ready');
        }

        if (resumeAt > 0) {
          // A few seconds before or after the saved point is fine and saves a slow exact seek
          await mpv.seekToKeyframe(resumeAt);
        }

        // A previous EOF/error leaves mpv paused (keep-open): a (re)load must always start playing
        void playAfterDelay().catch(console.error);

        lastKnownPositionRef.current = resumeAt;
        lastPlayingPositionRef.current = resumeAt;
        delivery.reset();
        setPlayerViewState({
          videoLoaded: true,
          isPlayerLoading: false,
          isErrorDialogOpen: false,
          isRecoveringPlaybackError: false,
        });
        return true;
      } catch (e) {
        console.error(e);
        setPlayerViewState({ isPlayerLoading: false, videoLoaded: false });
        return false;
      } finally {
        if (!completedFirstLoadAttemptRef.current) {
          completedFirstLoadAttemptRef.current = true;
          setPlayerViewState({ showInitialLoadingBackdrop: false });
        }
      }
    },
    [delivery.open, delivery.reset, mpv.loadUrl, mpv.waitForReady, mpv.seekToKeyframe],
  );

  /** A new mpv instance: a failed load ends the current one, and loading twice broke macOS. */
  const resetPlayer = useCallback(async () => {
    await mpv.stop();
    await mpv.embedMpv();
    await reapplyAppSettingsRef.current();
  }, [mpv.stop, mpv.embedMpv]);

  /** Loads the video, moving to a converted stream while it fails (only without Direct Play). */
  const loadWithFallback = useCallback(
    async (videoToPlay: Video, resumeAt = 0): Promise<boolean> => {
      const attempt = async (): Promise<boolean> => {
        if (await loadVideo(videoToPlay, resumeAt)) return true;
        // A refused session (server busy, user not allowed) would only be refused again
        const left = leavingRef.current || unmountedRef.current;
        if (left || delivery.refusedRef.current || !delivery.downgrade('load')) return false;
        await resetPlayer();
        return attempt();
      };
      return attempt();
    },
    [loadVideo, resetPlayer, delivery.downgrade, delivery.refusedRef],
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
    currentVideoRef.current = video ?? null;
    currentUserIdRef.current = currentUserId;
  }, [video, currentUserId]);

  useEffect(() => {
    if (!videoLoaded || !video || !currentUserId || watchStateTrackedRef.current) {
      return;
    }

    watchStateTrackedRef.current = true;

    updateWatchState({
      videoId: video.id,
      timeWatched: lastKnownPositionRef.current,
      watched: false,
    });
  }, [videoLoaded, video, currentUserId, updateWatchState]);

  useEffect(() => {
    if (!video || (!serverUrl && !downloadedVideo(video.id))) {
      return;
    }

    let cancelled = false;

    const loadInitialVideo = async () => {
      // The same page plays the next episode: nothing of the previous video may carry over
      watchStateTrackedRef.current = false;
      videoEndedTrackedRef.current = false;
      prematureEofRetriesRef.current = 0;
      lastRecoveryPositionRef.current = 0;
      setPlayerViewState({ videoLoaded: false });

      // The theme music of the page we come from may still be fading out and stopping mpv
      await waitForMpvCommands();
      if (cancelled) return;
      // Its stop recreated mpv after this page applied the app settings: apply them again
      await reapplyAppSettingsRef.current();
      if (cancelled) return;

      const initialPosition = getInitialPlaybackPosition(video);
      const loaded = await loadWithFallback(video, initialPosition);

      if (cancelled || loaded) {
        return;
      }

      setPlayerViewState({ errorMode: 'load', isErrorDialogOpen: true });
    };

    void loadInitialVideo();

    return () => {
      cancelled = true;
    };
  }, [video?.id, video?.fileSrc, serverUrl, getInitialPlaybackPosition, loadWithFallback, video]);

  /**
   * Loads the video again where it was. With `fresh`, on a new mpv instance (the delivery or the
   * audio changed); without it, as a recovery of the current one.
   */
  const reloadPlayback = useCallback(
    async (fresh: boolean) => {
      // One reload at a time: overlapping ones would recreate mpv under each other
      if (!video || leavingRef.current || playbackRecoveryInFlightRef.current) return;

      playbackRecoveryInFlightRef.current = true;
      setPlayerViewState({
        isRecoveringPlaybackError: true,
        isPlayerLoading: true,
        videoLoaded: false,
      });

      const position = lastKnownPositionRef.current;
      if (fresh) await resetPlayer();
      if (unmountedRef.current) return;
      let recovered = fresh
        ? await loadWithFallback(video, position)
        : await loadVideo(video, position);

      // The original file cannot be reopened: try a converted stream
      if (!recovered && !fresh && !unmountedRef.current && delivery.downgrade('load')) {
        await resetPlayer();
        recovered = await loadWithFallback(video, position);
      }

      playbackRecoveryInFlightRef.current = false;

      if (!recovered) {
        setPlayerViewState({
          errorMode: 'playback',
          isRecoveringPlaybackError: false,
          isPlaybackBuffering: false,
          isErrorDialogOpen: true,
        });
      }
    },
    [video, loadVideo, loadWithFallback, resetPlayer, delivery.downgrade],
  );

  const attemptPlaybackRecovery = useCallback(() => reloadPlayback(false), [reloadPlayback]);

  /** The connection or the device cannot keep up: ask the server for something lighter. */
  const adaptDelivery = useCallback(
    async (problem: PlaybackProblem) => {
      // A transcode only needs other segments; anything else is another stream to load
      if (problem === 'bandwidth' && (await delivery.lower())) return;
      if (delivery.downgrade(problem)) await reloadPlayback(true);
    },
    [delivery.lower, delivery.downgrade, reloadPlayback],
  );

  const restartPlayback = useCallback(() => reloadPlayback(true), [reloadPlayback]);

  /** Returns true when mpv hit EOF before the real end and the situation was handled here. */
  const handlePrematureEof = useCallback(
    async (eofReached: boolean, duration: number | null | undefined) => {
      // The stream was cut before the end (connection lost, server down): this is not a finished video
      if (!eofReached || isGenuineEnd(lastPlayingPositionRef.current, duration)) {
        return false;
      }

      if (prematureEofRetriesRef.current >= MAX_PREMATURE_EOF_RETRIES) {
        if (delivery.downgrade('load')) {
          prematureEofRetriesRef.current = 0;
          await reloadPlayback(true);
          return true;
        }
        setPlayerViewState({
          errorMode: 'playback',
          isPlaybackBuffering: false,
          isErrorDialogOpen: true,
        });
        return true;
      }

      prematureEofRetriesRef.current += 1;
      lastRecoveryPositionRef.current = lastKnownPositionRef.current;
      setPlayerViewState({ isPlaybackBuffering: false });
      await attemptPlaybackRecovery();
      return true;
    },
    [attemptPlaybackRecovery, reloadPlayback, delivery.downgrade],
  );

  /** Remembers where playback really is (never the EOF jump of a failed seek) and re-arms the retries. */
  const trackPlaybackPosition = useCallback((position: number | null | undefined, eof: boolean) => {
    if (eof || typeof position !== 'number' || !Number.isFinite(position) || position < 0) {
      return;
    }

    lastKnownPositionRef.current = position;
    lastPlayingPositionRef.current = position;

    // Real progress after the last recovery means the stream is healthy again
    if (position > lastRecoveryPositionRef.current + RECOVERY_PROGRESS_SECONDS) {
      prematureEofRetriesRef.current = 0;
    }
  }, []);

  const pollPlaybackHealth = useCallback(async () => {
    if (
      leavingRef.current ||
      healthCheckInFlightRef.current ||
      playbackRecoveryInFlightRef.current
    ) {
      return;
    }

    healthCheckInFlightRef.current = true;

    try {
      const playbackStatus = await mpv.getPlaybackStatus();
      trackPlaybackPosition(playbackStatus.position, playbackStatus.eofReached);

      if (await handlePrematureEof(playbackStatus.eofReached, playbackStatus.duration)) {
        return;
      }

      if (playbackStatus.idleActive && !playbackStatus.eofReached) {
        if (Date.now() - lastSeekedAtRef.current < 1500) {
          setPlayerViewState({ isPlaybackBuffering: true });
          return;
        }

        setPlayerViewState({ isPlaybackBuffering: false });
        await attemptPlaybackRecovery();
        return;
      }

      const buffering = playbackStatus.pausedForCache || playbackStatus.seeking;
      setPlayerViewState({ isPlaybackBuffering: buffering });

      const detected = delivery.monitor.sample(playbackStatus);
      if (detected) {
        await adaptDelivery(detected);
        return;
      }

      // Not awaited: measuring takes seconds and the health checks go on meanwhile
      void delivery.supervise(playbackStatus).then((reload) => {
        if (reload && !leavingRef.current) void reloadPlayback(true);
      });
    } catch (error) {
      console.error('Playback health check failed:', error);
      setPlayerViewState({ isPlaybackBuffering: false });
      await attemptPlaybackRecovery();
    } finally {
      healthCheckInFlightRef.current = false;
    }
  }, [
    attemptPlaybackRecovery,
    adaptDelivery,
    reloadPlayback,
    delivery.monitor,
    delivery.supervise,
    handlePrematureEof,
    trackPlaybackPosition,
    mpv.getPlaybackStatus,
  ]);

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
    if (!videoLoaded || !video || !currentUserId) {
      return;
    }

    const checkIfEnded = async () => {
      try {
        const playbackStatus = await mpv.getPlaybackStatus();

        if (
          !leavingRef.current &&
          playbackStatus.eofReached &&
          isGenuineEnd(lastPlayingPositionRef.current, playbackStatus.duration) &&
          !videoEndedTrackedRef.current
        ) {
          videoEndedTrackedRef.current = true;
          updateWatchState({
            videoId: video.id,
            timeWatched: lastKnownPositionRef.current,
            watched: true,
          });
          onPlaybackFinishedRef.current?.();
        }
      } catch (error) {
        console.error('Error checking if video ended:', error);
      }
    };

    const interval = window.setInterval(() => {
      void checkIfEnded();
    }, PLAYER_HEALTH_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
    };
  }, [videoLoaded, video, currentUserId, updateWatchState, mpv.getPlaybackStatus]);

  useEffect(() => {
    return () => {
      const currentVideo = currentVideoRef.current;
      const activeUserId = currentUserIdRef.current;

      if (
        currentVideo &&
        activeUserId &&
        watchStateTrackedRef.current &&
        !videoEndedTrackedRef.current
      ) {
        updateWatchState({
          videoId: currentVideo.id,
          timeWatched: lastKnownPositionRef.current,
          watched: false,
        });
      }

      // Already stopped when another video took over (see openOtherVideo)
      if (!leavingRef.current) void mpv.stop();
    };
  }, [updateWatchState, mpv.stop]);

  const handleGoBack = useCallback(async () => {
    await mpv.stop();
    await mpv.embedMpv();
    await leavePlayer(() => navigate(-1));
  }, [navigate, mpv.stop, mpv.embedMpv]);

  /** Leaves the player when the video finished and there is nothing else to play. */
  const closePlayer = useCallback(async () => {
    if (leavingRef.current) return;
    // Stopping mpv leaves it idle, which the health check would take for a failure and reload
    leavingRef.current = true;
    await handleGoBack();
  }, [handleGoBack]);

  /**
   * Plays another video (next episode) exactly as if the user left the player and opened it
   * again: same teardown as going back, then the page is mounted from scratch for the new video.
   * Loading a second file into the same mpv broke the video window glue on macOS.
   */
  const openOtherVideo = useCallback(
    async (videoId: string) => {
      if (leavingRef.current) return;
      leavingRef.current = true;
      setPlayerViewState({ videoLoaded: false, isPlayerLoading: true, isPlaybackBuffering: false });
      await mpv.stop();
      await mpv.embedMpv();
      navigate(`/video-player/${videoId}`, { replace: true });
    },
    [navigate, mpv.stop, mpv.embedMpv],
  );

  /** Marks the current video as watched (once), e.g. when skipping to the next episode. */
  const markCurrentAsWatched = useCallback(() => {
    if (!video || !currentUserId || videoEndedTrackedRef.current) return;
    videoEndedTrackedRef.current = true;
    updateWatchState({
      videoId: video.id,
      timeWatched: lastKnownPositionRef.current,
      watched: true,
    });
  }, [video, currentUserId, updateWatchState]);

  const handleRetry = useCallback(async () => {
    if (!video) {
      return;
    }

    setPlayerViewState({
      isErrorDialogOpen: false,
      videoLoaded: false,
      isPlayerLoading: true,
      isPlaybackBuffering: false,
    });

    // A failed load ends mpv's only file (idle=once): it ignores any later load. Start from a
    // new instance, as when entering the player.
    await mpv.stop();
    await mpv.embedMpv();
    await reapplyAppSettings();

    const retryPosition =
      errorMode === 'playback' ? lastKnownPositionRef.current : getInitialPlaybackPosition(video);
    const loaded = await loadWithFallback(video, retryPosition);

    if (!loaded) {
      setPlayerViewState({ isErrorDialogOpen: true });
      return;
    }

    setPlayerViewState({ isRecoveringPlaybackError: false });
  }, [
    errorMode,
    getInitialPlaybackPosition,
    loadWithFallback,
    video,
    mpv.stop,
    mpv.embedMpv,
    reapplyAppSettings,
  ]);

  useKeyboardBack({
    enabled: !videoLoaded && !isErrorDialogOpen,
    preAction: () => {
      void mpv.stop();
      void mpv.embedMpv();
    },
  });

  const shouldShowLoadingOverlay =
    !isErrorDialogOpen && (isPlayerLoading || isPlaybackBuffering || !videoLoaded);
  const shouldUseBlackLoadingBackdrop = !videoLoaded || showInitialLoadingBackdrop;

  const handleSeekCommitted = useCallback(
    (position: number) => {
      if (typeof position !== 'number' || !Number.isFinite(position) || position < 0) {
        return;
      }

      lastSeekedAtRef.current = Date.now();
      lastKnownPositionRef.current = position;
      lastPlayingPositionRef.current = position;
      // Buffering after a seek says nothing about the connection
      delivery.settle();
    },
    [delivery.settle],
  );

  return {
    isPageLoading: !video || loadingVideo,
    videoLoaded,
    isRecoveringPlaybackError,
    isErrorDialogOpen,
    errorMode,
    shouldShowLoadingOverlay,
    shouldUseBlackLoadingBackdrop,
    handleGoBack,
    handleRetry,
    handleSeekCommitted,
    markCurrentAsWatched,
    openOtherVideo,
    closePlayer,
    restartPlayback,
  };
}

function VideoPlayerPage() {
  const { videoId } = useParams();
  const navigate = useNavigate();
  const fromStart = !!useLocation().state?.fromStart;
  const { serverUrl, sessionUserId } = useServerStore((state) => ({
    serverUrl: state.selectedServer?.url ?? '',
    sessionUserId: state.currentUser?.id,
  }));
  // Without a session, a downloaded video keeps the progress of the last user
  const lastUserId = useDownloadsStore((state) => state.catalog.lastUserId);
  const currentUserId = sessionUserId ?? lastUserId;

  const reapplyAppSettings = useAppSettingsMpv();
  const delivery = usePlaybackDelivery(serverUrl);
  const { t } = useTranslation();

  const {
    data: video,
    isLoading: loadingVideo,
    isError: videoFailedToLoad,
  } = useGetVideo<Video>(videoId ?? '', {
    enabled: !!videoId && (serverUrl !== '' || !!downloadedVideo(videoId)),
  });
  const queue = useVideoQueue(video);
  const nextVideo = useNextVideo(queue);
  const previousEntry = queue.index > 0 ? queue.entries[queue.index - 1] : undefined;
  // In a movie made of several videos, the player says which one this is, as with an episode
  const { videos: movieVideos } = useMovieVideos(video);
  const videoName = video && movieVideos.length > 1 ? getVideoName(video) : undefined;
  const videoInfo = useMemo(() => (videoName ? { subtitle: videoName } : undefined), [videoName]);
  const autoplayNext = useSettingsStore((state) => state.settings.autoplayNext);
  const markCurrentAsWatchedRef = useRef<() => void>(() => {});
  const openOtherVideoRef = useRef<(videoId: string) => Promise<void>>(async () => {});
  const closePlayerRef = useRef<() => Promise<void>>(async () => {});

  // The player replaces itself: going back still leads to where playback was started from
  const playNextVideo = useCallback(() => {
    if (!nextVideo) return;
    markCurrentAsWatchedRef.current();
    nextVideo.remember();
    void openOtherVideoRef.current(nextVideo.video.id);
  }, [nextVideo]);

  // Going back or choosing from the queue is not finishing the video: it is not marked as watched
  const playQueueEntry = useCallback((entry: QueueEntry) => {
    entry.remember();
    void openOtherVideoRef.current(entry.video.id);
  }, []);

  const playPreviousVideo = useCallback(() => {
    if (previousEntry) playQueueEntry(previousEntry);
  }, [previousEntry, playQueueEntry]);

  const handlePlaybackFinished = useCallback(() => {
    // The last episode or video: nothing follows, so the player closes by itself
    if (!nextVideo) {
      void closePlayerRef.current();
      return;
    }
    if (autoplayNext) playNextVideo();
  }, [autoplayNext, nextVideo, playNextVideo]);

  const {
    isPageLoading,
    videoLoaded,
    isRecoveringPlaybackError,
    isErrorDialogOpen,
    errorMode,
    shouldShowLoadingOverlay,
    shouldUseBlackLoadingBackdrop,
    handleGoBack,
    handleRetry,
    handleSeekCommitted,
    markCurrentAsWatched,
    openOtherVideo,
    closePlayer,
    restartPlayback,
  } = useVideoPlayerPageController({
    delivery,
    video,
    loadingVideo,
    serverUrl,
    currentUserId,
    navigate,
    fromStart,
    onPlaybackFinished: handlePlaybackFinished,
    reapplyAppSettings,
  });
  markCurrentAsWatchedRef.current = markCurrentAsWatched;
  openOtherVideoRef.current = openOtherVideo;
  closePlayerRef.current = closePlayer;

  // The black of the loading goes away with a fade when the video starts
  const isLoadingOverlayMounted = useLingering(!!shouldShowLoadingOverlay, 450);
  const trackSelection = useTrackSelection(video, videoLoaded, delivery, restartPlayback);
  const refusedMessage =
    (delivery.refusedRef.current === 429 && t('playbackServerBusy')) ||
    (delivery.refusedRef.current === 403 && t('playbackTranscodingNotAllowed'));

  if (!video && videoFailedToLoad) {
    // Unknown id, no access or server error: never leave the user on an endless spinner
    return (
      <AppAlertDialog
        open
        subtitle="Unable to start playback"
        title="Video not available"
        description="This video could not be found or you do not have access to it."
        primaryAction={{ label: 'Go back', onPress: () => navigate(-1) }}
      />
    );
  }

  if (isPageLoading) {
    return <Loading />;
  }

  if (!video) {
    return <Loading />;
  }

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
          refusedMessage ||
          (errorMode === 'playback'
            ? 'Playback failed while the video was running. We tried to recover your session and could not continue streaming.'
            : 'We could not load this video in time. Please check your connection or try again.')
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
          key={video.id}
          video={video}
          trackSelection={trackSelection}
          onSeekCommitted={handleSeekCommitted}
          fileInfo={videoInfo}
          nextVideo={nextVideo}
          onPlayNext={playNextVideo}
          queue={queue}
          onPlayPrevious={playPreviousVideo}
          onPlayQueueEntry={playQueueEntry}
        />
      )}
    </>
  );
}

/** A new video is a new page: its player state starts from scratch, as when opened from the app. */
function VideoPlayerRoute() {
  const { videoId } = useParams();
  const { pathname } = useLocation();
  // A downloaded video is played with its own data: tracks and progress of the local file.
  // Decided once per video: finishing a download must not remount the player
  // biome-ignore lint/correctness/useExhaustiveDependencies: the path only changes with the video
  const local = useMemo(() => isLocalScreen(pathname), [videoId]);
  const page = <VideoPlayerPage key={videoId} />;
  return local ? <LocalScope key={videoId}>{page}</LocalScope> : page;
}

export default memo(VideoPlayerRoute);
