import {
  doesFocusableExist,
  setFocus,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import { formatTime } from '@seerial/domain';
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { Tertiary } from '@/shared/components/text';
import FlexBox from '@/shared/components/ui/flex-box';
import { useKeyboardShortcut } from '@/shared/hooks/use-keyboard-shortcut';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { useAcceleratedSeek } from '../../hooks/use-accelerated-seek';
import { useMpvPlayer } from '../../hooks/use-mpv-player';
import SeekIndicator from './seek-indicator';

/** The buttons on the right, in order: the arrow down goes to the first one there is. */
const RIGHT_BUTTON_KEYS = [
  NavigationFocusKeys.player.audioTracksButton,
  NavigationFocusKeys.player.subtitleTracksButton,
  NavigationFocusKeys.player.settingsButton,
];

interface TimelineSliderProps {
  position: number;
  setPosition: (pos: number) => void;
  duration: number;
  setDuration: (dur: number) => void;
  onSeekCommitted?: (position: number) => void;
  keyboardShortcutEnabled?: boolean;
  /** Space and Enter toggle playback; follows `keyboardShortcutEnabled` when not given. */
  toggleShortcutEnabled?: boolean;
  onFocusChange?: (focused: boolean) => void;
  togglePlayPause?: () => void;
  playbackControls?: {
    getPosition?: () => Promise<number>;
    getDuration?: () => Promise<number>;
    setPosition?: (position: number) => Promise<void>;
  };
}

function TimelineSlider({
  position,
  setPosition,
  duration,
  setDuration,
  onSeekCommitted,
  keyboardShortcutEnabled,
  toggleShortcutEnabled,
  onFocusChange,
  togglePlayPause,
  playbackControls,
}: TimelineSliderProps) {
  const seeking = useRef<boolean>(false);
  const seekQueueRef = useRef(Promise.resolve());
  const pendingSeekCountRef = useRef(0);
  const sliderRef = useRef<HTMLInputElement>(null);
  const [seekDirection, setSeekDirection] = useState<'left' | 'right' | null>(null);
  const mpv = useMpvPlayer();

  const { ref: focusableRef, focused } = useFocusable({
    focusKey: NavigationFocusKeys.player.timeline,
    onFocus: () => onFocusChange?.(true),
    onBlur: () => onFocusChange?.(false),
    onArrowPress: (direction) => {
      if (direction === 'left' || direction === 'right') {
        // Consume arrow left/right to seek, don't navigate away
        return false;
      }
      if (direction === 'up') {
        // Consume up arrow — controls visibility hook handles hiding
        return false;
      }
      const firstButton = RIGHT_BUTTON_KEYS.find((key) => doesFocusableExist(key));
      if (direction === 'down' && firstButton) {
        setFocus(firstButton);
        return false;
      }
      return true;
    },
  });

  const shortcutsEnabled = keyboardShortcutEnabled ?? focused;

  const getPlaybackPosition = useCallback(() => {
    if (playbackControls?.getPosition) {
      return playbackControls.getPosition();
    }

    return mpv.getPosition();
  }, [playbackControls, mpv.getPosition]);

  const getPlaybackDuration = useCallback(() => {
    if (playbackControls?.getDuration) {
      return playbackControls.getDuration();
    }

    return mpv.getDuration();
  }, [playbackControls, mpv.getDuration]);

  const setPlaybackPosition = useCallback(
    (nextPosition: number) => {
      if (playbackControls?.setPosition) {
        return playbackControls.setPosition(nextPosition);
      }

      return mpv.setPosition(nextPosition);
    },
    [playbackControls, mpv.setPosition],
  );

  const handleSeekStart = () => {
    seeking.current = true;
  };

  const handleSeekChange = (value: number) => {
    setPosition(value);
  };

  const handleSeekEnd = async (value: number) => {
    pendingSeekCountRef.current += 1;
    try {
      const currentDur = await getPlaybackDuration();
      const clamped = Math.max(0, Math.min(currentDur, value));
      const nextSeek = seekQueueRef.current.then(() => setPlaybackPosition(clamped));
      seekQueueRef.current = nextSeek.catch(() => undefined);
      await nextSeek;
      setPosition(clamped);
      setDuration(currentDur);
      onSeekCommitted?.(clamped);
    } catch (error) {
      console.error('Seek set failed:', error);
    } finally {
      pendingSeekCountRef.current = Math.max(0, pendingSeekCountRef.current - 1);
      seeking.current = pendingSeekCountRef.current > 0;
    }
  };

  const commitSeek = useCallback(
    async (target: number) => {
      pendingSeekCountRef.current += 1;
      seeking.current = true;

      try {
        const nextSeek = seekQueueRef.current.then(() => setPlaybackPosition(target));
        seekQueueRef.current = nextSeek.catch(() => undefined);
        await nextSeek;
        setPosition(target);
        onSeekCommitted?.(target);
      } catch (error) {
        console.error('Seek failed:', error);
      } finally {
        pendingSeekCountRef.current = Math.max(0, pendingSeekCountRef.current - 1);
        seeking.current = pendingSeekCountRef.current > 0;
      }
    },
    [onSeekCommitted, setPlaybackPosition, setPosition],
  );

  const getPlaybackState = useCallback(async () => {
    const [currentPosition, currentDuration] = await Promise.all([
      getPlaybackPosition(),
      getPlaybackDuration(),
    ]);
    return { position: currentPosition, duration: currentDuration };
  }, [getPlaybackPosition, getPlaybackDuration]);

  const previewSeek = useCallback(
    (target: number, currentDuration: number) => {
      setPosition(target);
      setDuration(currentDuration);
    },
    [setPosition, setDuration],
  );

  // While enabled: a tap jumps 10 s, holding scrubs faster and faster
  const { isHolding } = useAcceleratedSeek({
    enabled: shortcutsEnabled,
    getPlaybackState,
    onPreview: previewSeek,
    onCommit: commitSeek,
    onStart: (direction) => setSeekDirection(direction < 0 ? 'left' : 'right'),
  });

  // Watched part of the bar, also used for the knob label
  const fillPercent = duration > 0 ? Math.min(100, Math.max(0, (position / duration) * 100)) : 0;

  useKeyboardShortcut({
    key: [' ', 'Enter', 'Spacebar'],
    enabled: toggleShortcutEnabled ?? shortcutsEnabled,
    onKeyDown: useCallback(
      (e: KeyboardEvent) => {
        e.preventDefault();
        togglePlayPause?.();
      },
      [togglePlayPause],
    ),
  });

  const syncPlaybackPosition = useEffectEvent(() => {
    if (!seeking.current && !isHolding()) {
      getPlaybackPosition().then(setPosition).catch(console.error);
    }
  });

  // Update position every 500ms if not seeking; right away when the controls appear, so the
  // bar never shows where playback was the last time they were on screen
  useEffect(() => {
    syncPlaybackPosition();
    const interval = setInterval(() => {
      syncPlaybackPosition();
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <FlexBox direction="column" width={'100%'} gap={0.5}>
      <SeekIndicator direction={seekDirection} onAnimationEnd={() => setSeekDirection(null)} />
      <div ref={focusableRef} style={{ position: 'relative', width: '100%' }}>
        <input
          ref={sliderRef}
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={position}
          style={{ '--value-percent': `${fillPercent}%` } as CSSProperties}
          onMouseDown={handleSeekStart}
          onChange={(e) => handleSeekChange(parseFloat(e.target.value))}
          onMouseUp={(e) => handleSeekEnd(parseFloat((e.target as HTMLInputElement).value))}
          onTouchEnd={() => handleSeekEnd(position)}
          tabIndex={-1}
          className={`
          w-full h-3 rounded-lg appearance-none cursor-pointer outline-none ring-0
          bg-stone-600/40
          ${focused ? 'bg-[linear-gradient(to_right,var(--app-color)_0%,var(--app-color)_var(--value-percent),transparent_var(--value-percent),transparent_100%)]' : ''}
          transition-all duration-200

          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-0.75 
          [&::-webkit-slider-thumb]:h-3  
          [&::-webkit-slider-thumb]:bg-white
          [&::-webkit-slider-thumb]:shadow-md
          [&::-webkit-slider-thumb]:transition-all 
          [&::-webkit-slider-thumb]:duration-200 

          [&::-moz-range-progress]:bg-white 
          [&::-moz-range-track]:bg-stone-600

          ${
            focused
              ? `h-4
            [&::-webkit-slider-thumb]:h-4
            [&::-webkit-slider-thumb]:bg-white`
              : ''
          }
        `}
        />

        {/* Current time indicator */}
        <div className="timeline-slider-label" style={{ left: `${fillPercent}%` }}>
          {formatTime(position)}
        </div>
      </div>
      <FlexBox width={'100%'} justify="end">
        <Tertiary>{formatTime(duration - position)}</Tertiary>
      </FlexBox>
    </FlexBox>
  );
}

export default TimelineSlider;
