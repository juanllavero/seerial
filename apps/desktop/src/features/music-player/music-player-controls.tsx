import type { Song } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import { Languages, List, MicVocal, SkipBack, SkipForward } from 'lucide-react';
import {
  type Dispatch,
  memo,
  type SetStateAction,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { lyricsEditorPath } from '@/features/lyrics-editor';
import LyricsOptionsMenu from '@/features/music-player/lyrics-options-menu';
import TimelineSlider from '@/features/video-player/components/controls/timeline-slider';
import LiquidGlass from '@/shared/components/glass/liquid-glass';
import Loading from '@/shared/components/loading';
import { MENU_PANEL_CLASS } from '@/shared/components/menus/menu-row';
import { NavigationButton } from '@/shared/components/navigation';
import FlexBox from '@/shared/components/ui/flex-box';
import { DolbyAtmosLogoIcon } from '@/shared/components/ui/icon-library';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import QueueMenu from './queue-menu';

const PLAYER_CONTROLS_AUTO_HIDE_MS = 5000;

interface MusicPlayerControlsProps {
  t: (key: string) => string;
  currentSong: Song | null;
  playerState: {
    isExpanded: boolean;
    isShown: boolean;
    isPlaying: boolean;
    isLoading: boolean;
  };
  currentTime: number;
  playerDuration: number;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  togglePlayPause: () => Promise<void>;
  getActivePlaybackPosition: () => Promise<number>;
  getActivePlaybackDuration: () => Promise<number>;
  setActivePlaybackPosition: (position: number) => Promise<void>;
  lyricsState: {
    showLyrics: boolean;
    isLyricsButtonDisabled: boolean;
    isLyricsOptionsOpen: boolean;
    isLyricsOptionsButtonDisabled: boolean;
    hasLyrics: boolean;
    hasPronunciation: boolean;
    showPronunciation: boolean;
    hasTranslation: boolean;
    showTranslation: boolean;
  };
  setShowLyrics: (showLyrics: boolean) => void;
  setIsLyricsOptionsOpen: Dispatch<SetStateAction<boolean>>;
  setShowPronunciation: Dispatch<SetStateAction<boolean | null>>;
  setShowTranslation: (value: boolean) => void;
  closeLyricsOptions: (restoreFocus?: boolean) => void;
  atmosState: {
    isAtmosActive: boolean;
    isAtmosAvailable: boolean;
  };
  toggleAtmos: () => Promise<void>;
  isQueueMenuOpen: boolean;
  setIsQueueMenuOpen: Dispatch<SetStateAction<boolean>>;
  songQueue: Song[];
  selectSong: (song: Song | null) => void;
}

function MusicPlayerControlsContent({
  playerUi,
  currentTime,
  playerDuration,
  setCurrentTime,
  setDuration,
  handleTimelineFocusChange,
  togglePlayPause,
  getActivePlaybackPosition,
  getActivePlaybackDuration,
  setActivePlaybackPosition,
  queueState,
  atmosUi,
  toggleAtmos,
  t,
  currentSong,
  songQueue,
  handlePlayPrevious,
  handlePlayNextSong,
  lyricsUi,
  setIsLyricsOptionsOpen,
  setShowLyrics,
  setShowPronunciation,
  setShowTranslation,
  closeLyricsOptions,
}: {
  playerUi: {
    arePlayerControlsVisible: boolean;
    isLoading: boolean;
  };
  currentTime: number;
  playerDuration: number;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  handleTimelineFocusChange: (focused: boolean) => void;
  togglePlayPause: () => Promise<void>;
  getActivePlaybackPosition: () => Promise<number>;
  getActivePlaybackDuration: () => Promise<number>;
  setActivePlaybackPosition: (position: number) => Promise<void>;
  queueState: {
    isQueueMenuOpen: boolean;
    setIsQueueMenuOpen: Dispatch<SetStateAction<boolean>>;
  };
  atmosUi: {
    isAtmosActive: boolean;
    isAtmosAvailable: boolean;
  };
  toggleAtmos: () => Promise<void>;
  t: (key: string) => string;
  currentSong: Song | null;
  songQueue: Song[];
  handlePlayPrevious: () => void;
  handlePlayNextSong: () => void;
  lyricsUi: {
    isLyricsButtonDisabled: boolean;
    showLyrics: boolean;
    isLyricsOptionsOpen: boolean;
    isLyricsOptionsButtonDisabled: boolean;
    hasLyrics: boolean;
    hasPronunciation: boolean;
    showPronunciation: boolean;
    hasTranslation: boolean;
    showTranslation: boolean;
  };
  setIsLyricsOptionsOpen: Dispatch<SetStateAction<boolean>>;
  setShowLyrics: (showLyrics: boolean) => void;
  setShowPronunciation: Dispatch<SetStateAction<boolean | null>>;
  setShowTranslation: (value: boolean) => void;
  closeLyricsOptions: (restoreFocus?: boolean) => void;
}) {
  const { arePlayerControlsVisible, isLoading } = playerUi;
  const { isQueueMenuOpen, setIsQueueMenuOpen } = queueState;
  const { isAtmosActive, isAtmosAvailable } = atmosUi;
  const {
    isLyricsButtonDisabled,
    showLyrics,
    isLyricsOptionsOpen,
    isLyricsOptionsButtonDisabled,
    hasPronunciation,
    showPronunciation,
    hasTranslation,
    showTranslation,
  } = lyricsUi;

  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const openLyricsEditor = useCallback(() => {
    const { currentSong: song, album } = useMusicStore.getState();
    if (!song?.id) return;
    setIsLyricsOptionsOpen(false);
    navigate(lyricsEditorPath(song.id), { state: { song, album } });
  }, [navigate, setIsLyricsOptionsOpen]);

  // The options menu is centred on its button, moved left when it would not fit on screen
  const [lyricsMenuShift, setLyricsMenuShift] = useState(0);
  const lyricsMenuRef = useCallback((menu: HTMLDivElement | null) => {
    const anchor = menu?.parentElement?.getBoundingClientRect();
    if (!menu || !anchor) {
      return;
    }

    const screenMargin = window.innerHeight * 0.02;
    const centeredRightEdge = anchor.left + anchor.width / 2 + menu.offsetWidth / 2;
    setLyricsMenuShift(Math.min(0, window.innerWidth - screenMargin - centeredRightEdge));
  }, []);

  return (
    <>
      {/* In the middle of the screen, over everything, and it stays while the controls hide */}
      {!!isLoading && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
          <Loading />
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-[3.5vh] z-30 flex justify-center px-[4vh]">
        <div className="pointer-events-auto w-full max-w-[160dvh]">
          <div className="flex w-full justify-between pb-4" />

          {/* Only the controls hide: the loader stays visible */}
          <FlexBox
            direction="column"
            gap={2}
            align="center"
            width="100%"
            className={`transition-opacity duration-300 linear ${
              arePlayerControlsVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <TimelineSlider
              position={currentTime}
              setPosition={setCurrentTime}
              duration={playerDuration}
              setDuration={setDuration}
              onFocusChange={handleTimelineFocusChange}
              togglePlayPause={togglePlayPause}
              playbackControls={{
                getPosition: getActivePlaybackPosition,
                getDuration: getActivePlaybackDuration,
                setPosition: setActivePlaybackPosition,
              }}
            />

            <AnimatePresence initial={false}>
              <QueueMenu isOpen={isQueueMenuOpen} onClose={setIsQueueMenuOpen} />
            </AnimatePresence>

            <FlexBox gap={1} width={'100%'} justify="space-between" align="center" className="pt-4">
              <div className="flex gap-2">
                <NavigationButton
                  variant="ghost"
                  className="rounded-xl!"
                  customKey={NavigationFocusKeys.player.rewindButton}
                  hideText
                  onClick={handlePlayPrevious}
                >
                  <SkipBack fill="currentColor" size={'2vh'} />
                </NavigationButton>
                {currentSong && songQueue.length > songQueue.indexOf(currentSong) + 1 && (
                  <NavigationButton
                    variant="ghost"
                    className="rounded-xl!"
                    customKey={NavigationFocusKeys.player.forwardButton}
                    hideText
                    onClick={handlePlayNextSong}
                  >
                    <SkipForward fill="currentColor" size={'2vh'} />
                  </NavigationButton>
                )}
              </div>

              <div className="flex gap-2">
                {!!isAtmosAvailable && (
                  <NavigationButton
                    variant="ghost"
                    className="rounded-xl!"
                    customKey={NavigationFocusKeys.player.atmosButton}
                    title={isAtmosActive ? t('dolbyAtmosOn') : t('dolbyAtmosOff')}
                    hideText
                    selected={isAtmosActive}
                    disabled={isLoading}
                    onClick={() => {
                      void toggleAtmos();
                    }}
                  >
                    <DolbyAtmosLogoIcon className="size-[2.2dvh]" />
                  </NavigationButton>
                )}

                {!isLyricsButtonDisabled && (
                  <NavigationButton
                    variant="ghost"
                    className="rounded-xl!"
                    customKey={NavigationFocusKeys.player.lyricsButton}
                    title={t('lyrics')}
                    hideText
                    selected={showLyrics}
                    onClick={() => {
                      if (showLyrics) {
                        setIsLyricsOptionsOpen(false);
                      }

                      setShowLyrics(!showLyrics);
                    }}
                  >
                    <MicVocal size={'2dvh'} />
                  </NavigationButton>
                )}
                {!isLyricsOptionsButtonDisabled && (
                  <div className="relative">
                    <NavigationButton
                      variant="ghost"
                      className="rounded-xl!"
                      customKey={NavigationFocusKeys.player.lyricsOptionsButton}
                      title={t('lyricsOptions')}
                      hideText
                      selected={isLyricsOptionsOpen}
                      onClick={() => {
                        setIsLyricsOptionsOpen((currentValue) => !currentValue);
                      }}
                    >
                      <Languages size={'2dvh'} />
                    </NavigationButton>

                    <AnimatePresence initial={false}>
                      {isLyricsOptionsOpen && (
                        <m.div
                          key="lyrics-options-menu"
                          ref={lyricsMenuRef}
                          style={{ marginLeft: lyricsMenuShift }}
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 16 }}
                          transition={{ duration: 0.18, ease: 'easeOut' }}
                          // The glass is here, where it fades: inside of what fades it would see nothing
                          className={`${MENU_PANEL_CLASS} absolute bottom-[calc(100%+1.4vh)] left-1/2 z-40 -translate-x-1/2`}
                        >
                          <LiquidGlass />
                          <LyricsOptionsMenu
                            open={isLyricsOptionsOpen}
                            triggerFocusKey={NavigationFocusKeys.player.lyricsOptionsButton}
                            pronunciationOption={{
                              label: t('lyricsPronunciation'),
                              available: hasPronunciation,
                              selected: showPronunciation,
                            }}
                            translationOption={{
                              label: t('lyricsTranslation'),
                              available: hasTranslation,
                              selected: showTranslation,
                            }}
                            onTogglePronunciation={() => {
                              setShowPronunciation((currentValue) => !currentValue);
                            }}
                            onToggleTranslation={() => {
                              setShowTranslation(!showTranslation);
                            }}
                            editOption={
                              isAdmin
                                ? { label: t('leEditLyrics'), onSelect: openLyricsEditor }
                                : undefined
                            }
                            onClose={() => closeLyricsOptions()}
                          />
                        </m.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                <NavigationButton
                  variant="ghost"
                  className="rounded-xl!"
                  customKey={NavigationFocusKeys.player.openQueueButton}
                  hideText
                  selected={isQueueMenuOpen}
                  onClick={() => setIsQueueMenuOpen(true)}
                >
                  <List size={'2dvh'} />
                </NavigationButton>
              </div>
            </FlexBox>
          </FlexBox>
        </div>
      </div>
    </>
  );
}

function MusicPlayerControls({
  t,
  currentSong,
  playerState,
  currentTime,
  playerDuration,
  setCurrentTime,
  setDuration,
  togglePlayPause,
  getActivePlaybackPosition,
  getActivePlaybackDuration,
  setActivePlaybackPosition,
  lyricsState,
  setShowLyrics,
  setIsLyricsOptionsOpen,
  setShowPronunciation,
  setShowTranslation,
  closeLyricsOptions,
  atmosState,
  toggleAtmos,
  isQueueMenuOpen,
  setIsQueueMenuOpen,
  songQueue,
  selectSong,
}: MusicPlayerControlsProps) {
  const { isExpanded, isShown, isPlaying, isLoading } = playerState;
  const {
    showLyrics,
    isLyricsButtonDisabled,
    isLyricsOptionsOpen,
    isLyricsOptionsButtonDisabled,
    hasLyrics,
    hasPronunciation,
    showPronunciation,
    hasTranslation,
    showTranslation,
  } = lyricsState;
  const controlsHideTimeoutRef = useRef<number | null>(null);
  const isTimelineFocusedRef = useRef(false);
  const timelineFocusedAtRef = useRef(0);
  const arePlayerControlsVisibleRef = useRef(false);
  const hasInteractedRef = useRef(false);

  const handleTimelineFocusChange = useCallback((focused: boolean) => {
    isTimelineFocusedRef.current = focused;
    if (focused) {
      timelineFocusedAtRef.current = Date.now();
      // Focusing the timeline on its own (when the player opens) does not show the controls
      if (hasInteractedRef.current) setArePlayerControlsVisible(true);
    }
  }, []);
  // The controls come out hidden when the player opens, until the user presses a button
  const [arePlayerControlsVisible, setArePlayerControlsVisible] = useState(false);

  useEffect(() => {
    arePlayerControlsVisibleRef.current = arePlayerControlsVisible;
  }, [arePlayerControlsVisible]);

  const clearControlsHideTimeout = useCallback(() => {
    if (controlsHideTimeoutRef.current !== null) {
      window.clearTimeout(controlsHideTimeoutRef.current);
      controlsHideTimeoutRef.current = null;
    }
  }, []);

  const showPlayerControls = useCallback(() => {
    setArePlayerControlsVisible(true);
  }, []);

  const scheduleControlsAutoHide = useCallback(() => {
    clearControlsHideTimeout();
    if (!hasInteractedRef.current) return;

    if (!isExpanded || !isShown || !isTimelineFocusedRef.current || !isPlaying) {
      setArePlayerControlsVisible(true);
      return;
    }

    setArePlayerControlsVisible(true);
    controlsHideTimeoutRef.current = window.setTimeout(() => {
      setArePlayerControlsVisible(false);
      controlsHideTimeoutRef.current = null;
    }, PLAYER_CONTROLS_AUTO_HIDE_MS);
  }, [clearControlsHideTimeout, isExpanded, isShown, isPlaying]);

  const skipToNext = useMusicStore((state) => state.skipToNext);

  const handlePlayNextSong = useCallback(() => {
    // Shuffle-aware and matched by song id (the queue may hold other instances of the playing song)
    skipToNext();
  }, [skipToNext]);

  const handlePlayPrevious = useCallback(() => {
    if (!currentSong) {
      return;
    }

    const currentSongIndex = songQueue.findIndex((song) => song.id === currentSong.id);
    if (currentSongIndex <= 0) {
      // First song (or not in the queue): restart it. Moving mpv matters, not just the UI clock.
      setCurrentTime(0);
      void setActivePlaybackPosition(0).catch(console.error);
      return;
    }

    selectSong(songQueue[currentSongIndex - 1]);
  }, [songQueue, selectSong, currentSong, setCurrentTime, setActivePlaybackPosition]);

  useEffect(() => {
    scheduleControlsAutoHide();

    return () => {
      clearControlsHideTimeout();
    };
  }, [clearControlsHideTimeout, scheduleControlsAutoHide]);

  const showPlayerControlsEvent = useEffectEvent(() => {
    showPlayerControls();
  });

  const scheduleControlsAutoHideEvent = useEffectEvent(() => {
    scheduleControlsAutoHide();
  });

  const clearControlsHideTimeoutEvent = useEffectEvent(() => {
    clearControlsHideTimeout();
  });

  useEffect(() => {
    if (!isShown || !isExpanded) {
      hasInteractedRef.current = false;
      setArePlayerControlsVisible(false);
      clearControlsHideTimeoutEvent();
      return;
    }

    const handleControlsActivity = (e: KeyboardEvent) => {
      const isFirstInteraction = !hasInteractedRef.current;
      hasInteractedRef.current = true;
      const recentlyFocusedTimeline = Date.now() - timelineFocusedAtRef.current < 120;

      if (
        !isFirstInteraction &&
        isTimelineFocusedRef.current &&
        e.key === 'ArrowUp' &&
        !recentlyFocusedTimeline
      ) {
        clearControlsHideTimeoutEvent();

        if (arePlayerControlsVisibleRef.current) {
          setArePlayerControlsVisible(false);
          return;
        }

        setArePlayerControlsVisible(true);
        scheduleControlsAutoHideEvent();
        return;
      }

      showPlayerControlsEvent();

      if (isTimelineFocusedRef.current) {
        scheduleControlsAutoHideEvent();
        return;
      }

      clearControlsHideTimeoutEvent();
    };

    window.addEventListener('keydown', handleControlsActivity);

    return () => {
      window.removeEventListener('keydown', handleControlsActivity);
    };
  }, [isExpanded, isShown]);

  return (
    <LazyMotion features={domAnimation}>
      <MusicPlayerControlsContent
        playerUi={{ arePlayerControlsVisible, isLoading }}
        currentTime={currentTime}
        playerDuration={playerDuration}
        setCurrentTime={setCurrentTime}
        setDuration={setDuration}
        handleTimelineFocusChange={handleTimelineFocusChange}
        togglePlayPause={togglePlayPause}
        getActivePlaybackPosition={getActivePlaybackPosition}
        getActivePlaybackDuration={getActivePlaybackDuration}
        setActivePlaybackPosition={setActivePlaybackPosition}
        queueState={{ isQueueMenuOpen, setIsQueueMenuOpen }}
        t={t}
        atmosUi={atmosState}
        toggleAtmos={toggleAtmos}
        currentSong={currentSong}
        songQueue={songQueue}
        handlePlayPrevious={handlePlayPrevious}
        handlePlayNextSong={handlePlayNextSong}
        lyricsUi={{
          isLyricsButtonDisabled,
          showLyrics,
          isLyricsOptionsOpen,
          isLyricsOptionsButtonDisabled,
          hasLyrics,
          hasPronunciation,
          showPronunciation,
          hasTranslation,
          showTranslation,
        }}
        setIsLyricsOptionsOpen={setIsLyricsOptionsOpen}
        setShowLyrics={setShowLyrics}
        setShowPronunciation={setShowPronunciation}
        setShowTranslation={setShowTranslation}
        closeLyricsOptions={closeLyricsOptions}
      />
    </LazyMotion>
  );
}

export default memo(MusicPlayerControls);
