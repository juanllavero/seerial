import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { ListVideo, SkipBack, SkipForward } from 'lucide-react';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import MenuRow, { scrollFocusedRowIntoView } from '@/shared/components/menus/menu-row';
import { NavigationButton } from '@/shared/components/navigation';
import { useKeyboardShortcut } from '@/shared/hooks/use-keyboard-shortcut';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import type { QueueEntry, VideoQueue } from '../../hooks/use-video-queue';
import PlayerMenu from '../player-menu';

const getEntryFocusKey = (index: number) => `player-queue-video-${index}`;

interface QueueControlsProps {
  queue: VideoQueue;
  onPlayPrevious: () => void;
  onPlayNext: () => void;
  onPlayEntry: (entry: QueueEntry) => void;
  onPanelChange?: (open: boolean) => void;
}

/** Previous, next and the list of what is queued: the episodes or the videos of the movie. */
function QueueControls({
  queue,
  onPlayPrevious,
  onPlayNext,
  onPlayEntry,
  onPanelChange,
}: QueueControlsProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { entries, index } = queue;

  const hasPrevious = index > 0;
  const hasNext = index !== -1 && index < entries.length - 1;

  const changeOpen = useCallback(
    (value: boolean) => {
      setOpen(value);
      onPanelChange?.(value);
    },
    [onPanelChange],
  );

  const close = useCallback(() => {
    changeOpen(false);
    setTimeout(() => setFocus(NavigationFocusKeys.player.queueButton), 30);
  }, [changeOpen]);

  useKeyboardShortcut({
    key: ['Escape', 'Backspace'],
    enabled: open,
    onKeyDown: useCallback(
      (event: KeyboardEvent) => {
        event.preventDefault();
        close();
      },
      [close],
    ),
  });

  // The panel opens on the video being played
  useEffect(() => {
    if (!open) return;
    const focusTimeout = window.setTimeout(() => {
      const focusKey = getEntryFocusKey(Math.max(index, 0));
      setFocus(focusKey);
      scrollFocusedRowIntoView(focusKey);
    }, 30);
    return () => window.clearTimeout(focusTimeout);
  }, [open, index]);

  // Alone, a video has nothing to go to
  if (entries.length < 2) return null;

  return (
    <div className="relative flex items-center gap-2">
      <NavigationButton
        variant="ghost"
        customKey={NavigationFocusKeys.player.previousVideoButton}
        title={t('previousVideo')}
        disabled={!hasPrevious}
        className="rounded-xl! p-2 disabled:opacity-40"
        onClick={onPlayPrevious}
      >
        <SkipBack size={'2dvh'} />
      </NavigationButton>
      <NavigationButton
        variant="ghost"
        customKey={NavigationFocusKeys.player.nextVideoButton}
        title={t('nextVideo')}
        disabled={!hasNext}
        className="rounded-xl! p-2 disabled:opacity-40"
        onClick={onPlayNext}
      >
        <SkipForward size={'2dvh'} />
      </NavigationButton>
      <NavigationButton
        variant="ghost"
        customKey={NavigationFocusKeys.player.queueButton}
        title={t('queue')}
        className={`rounded-xl! p-2 ${open ? 'bg-white text-black' : ''}`}
        onClick={() => changeOpen(!open)}
      >
        <ListVideo size={'2dvh'} />
      </NavigationButton>

      <PlayerMenu open={open} align="left" title={t('queue')} onClose={close}>
        {entries.map((entry, position) => (
          <MenuRow
            key={entry.video.id}
            focusKey={getEntryFocusKey(position)}
            label={entry.title}
            detail={entry.label}
            isSelected={position === index}
            onClick={() => {
              changeOpen(false);
              if (position !== index) onPlayEntry(entry);
            }}
          />
        ))}
      </PlayerMenu>
    </div>
  );
}

export default memo(QueueControls);
