import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { RepeateMode } from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import { domAnimation, LazyMotion, m } from 'framer-motion';
import { t } from 'i18next';
import { Repeat, Repeat1, Shuffle } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { shallow } from 'zustand/shallow';
import SongCard from '@/features/details/album/components/song-card';
import LiquidGlass from '@/shared/components/glass/liquid-glass';
import { MENU_BACKDROP_CLASS, MENU_PANEL_CLASS } from '@/shared/components/menus/menu-row';
import {
  NavigationButton,
  NavigationContainer,
  NavigationScrollView,
} from '@/shared/components/navigation';
import FlexBox from '@/shared/components/ui/flex-box';
import { NavigationFocusKeys } from '@/shared/navigation/constants';

interface QueueMenuProps {
  isOpen: boolean;
  onClose: (state: boolean) => void;
}

function QueueMenu({ isOpen, onClose }: QueueMenuProps) {
  const {
    currentSong,
    songQueue,
    repeateMode,
    setRepeateMode,
    isShuffling,
    setIsShuffling,
    handleSongSelect,
    isPlaying,
  } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      songQueue: state.songQueue,
      repeateMode: state.repeateMode,
      setRepeateMode: state.setRepeateMode,
      isShuffling: state.isShuffling,
      setIsShuffling: state.setIsShuffling,
      handleSongSelect: state.handleSongSelect,
      isPlaying: state.isPlaying,
    }),
    shallow,
  );
  const [focusedSongId, setFocusedSongId] = useState<string | undefined>(undefined);

  const currentSongQueueIndex = useMemo(() => {
    if (!currentSong?.id) {
      return -1;
    }

    return songQueue.findIndex((song) => song.id === currentSong.id);
  }, [currentSong?.id, songQueue]);

  // Queues that mix albums (playlists) show each song's cover, like the playlist details
  const hasMixedAlbums = useMemo(
    () => new Set(songQueue.map((song) => song.albumId ?? song.id)).size > 1,
    [songQueue],
  );

  const toggleRepeatMode = useCallback(() => {
    setRepeateMode(
      repeateMode === RepeateMode.NONE
        ? RepeateMode.REPEAT_ALL
        : repeateMode === RepeateMode.REPEAT_ALL
          ? RepeateMode.REPEAT_ONE
          : RepeateMode.NONE,
    );
  }, [repeateMode, setRepeateMode]);

  const getQueueSongFocusKey = useCallback((index: number): string => {
    return `player-queue-song-${index}`;
  }, []);

  const selectSongFromQueue = useCallback(
    (index: number) => {
      handleSongSelect(index);
      onClose(false);

      window.setTimeout(() => {
        setFocus(NavigationFocusKeys.player.timeline);
      }, 30);
    },
    [onClose, handleSongSelect],
  );

  useEffect(() => {
    if (!isOpen) return;

    window.setTimeout(() => {
      if (currentSongQueueIndex >= 0) {
        setFocus(getQueueSongFocusKey(currentSongQueueIndex));
        return;
      }

      setFocus(NavigationFocusKeys.player.repeatButton);
    }, 30);
  }, [isOpen, currentSongQueueIndex, getQueueSongFocusKey]);

  if (!isOpen) return null;

  return (
    <LazyMotion features={domAnimation}>
      <m.div
        key="queue-menu-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className={`${MENU_BACKDROP_CLASS} z-35`}
        onClick={() => onClose(false)}
      />
      <NavigationContainer
        isFocusBoundary
        focusBoundaryDirections={['up', 'down', 'left', 'right']}
        className="fixed right-[8vh] top-[10vh] z-40 max-h-[70vh] w-[60vh]"
      >
        <m.div
          key="queue-menu-panel"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className={MENU_PANEL_CLASS}
        >
          <LiquidGlass />
          <div className="flex items-center justify-between px-[2.7dvh] pt-[1.8dvh] pb-[0.6dvh]">
            <div className="font-bold text-[2.4dvh] text-white leading-tight">{t('upNext')}</div>
            <FlexBox align="center" gap={0.6}>
              <NavigationButton
                customKey={NavigationFocusKeys.player.repeatButton}
                menuLook
                className="rounded-[1.4dvh] p-[1.1dvh]"
                selected={repeateMode !== RepeateMode.NONE}
                onClick={toggleRepeatMode}
              >
                {repeateMode === RepeateMode.REPEAT_ONE ? (
                  <Repeat1 size={'2.6dvh'} />
                ) : (
                  <Repeat size={'2.6dvh'} />
                )}
              </NavigationButton>
              <NavigationButton
                customKey={NavigationFocusKeys.player.shuffleButton}
                title={t('shuffle')}
                menuLook
                className="rounded-[1.4dvh] p-[1.1dvh]"
                selected={isShuffling}
                onClick={() => setIsShuffling(!isShuffling)}
              >
                <Shuffle size={'2.6dvh'} />
              </NavigationButton>
            </FlexBox>
          </div>

          <NavigationScrollView
            isFocusBoundary
            direction="vertical"
            scrollMode="center"
            focusedElementId={focusedSongId}
            focusBoundaryDirections={['down', 'left', 'right']}
            className="flex flex-col gap-[0.4dvh] px-[0.9dvh]! pb-[0.9dvh] max-h-[70vh]"
            isRestoringFocus={false}
          >
            {songQueue.map((song, index) => (
              <SongCard
                key={song.id}
                focusKey={getQueueSongFocusKey(index)}
                song={song}
                currentSongId={currentSong?.id}
                focusedSongId={focusedSongId === getQueueSongFocusKey(index) ? song.id : undefined}
                isPlaying={isPlaying}
                displayNumber={index + 1}
                showCover={hasMixedAlbums}
                compact
                onFocus={() => setFocusedSongId(getQueueSongFocusKey(index))}
                onClick={() => selectSongFromQueue(index)}
              />
            ))}
          </NavigationScrollView>
        </m.div>
      </NavigationContainer>
    </LazyMotion>
  );
}

export default memo(QueueMenu);
