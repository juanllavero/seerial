import { setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo } from 'react';
import { Romanized } from '@/shared/components/text';
import CardOutline from '@/shared/components/ui/card-outline';
import FlexBox from '@/shared/components/ui/flex-box';
import { useLongPressEnter } from '@/shared/hooks/use-long-press-enter';
import { useImagesRevision } from '@/shared/images/image-revision';
import { getImageSrc } from '@/shared/images/image-source';
import { useSettingsStore } from '@/shared/stores';
import { MusicExtraCardFocusProvider, useMusicExtraCardFocus } from './music-extra-card-context';

interface MusicExtraCardProps {
  thumbnailSrc?: string;
  title: string;
  subtitle?: string;
  customKey: string;
  width?: string;
  onFocus?: () => void;
  action?: () => void;
  /** Holding Enter: a menu with more things to do with the video */
  onLongPress?: () => void;
  onArrowPress?: (direction: string) => boolean;
}

function MusicExtraCardComponent({
  thumbnailSrc,
  title,
  subtitle,
  customKey,
  width = '30vh',
  onFocus,
  action,
  onLongPress,
  onArrowPress,
}: MusicExtraCardProps) {
  const { ref, focused } = useFocusable({
    focusKey: customKey,
    // With a long press, Enter is handled on release (see useLongPressEnter)
    onEnterPress: onLongPress ? undefined : action,
    onArrowPress,
    onFocus: () => {
      setFocusedKey(customKey);
      onFocus?.();
    },
  });

  useLongPressEnter(focused, onLongPress, action);

  const { setFocusedKey } = useMusicExtraCardFocus();
  const cardRoundness = useSettingsStore((state) => state.settings.cardRoundness);

  useImagesRevision();
  const thumbnail = getImageSrc(thumbnailSrc, { tmdbSize: 'w500' });

  return (
    <FlexBox
      ref={ref}
      data-focus-key={customKey}
      onClick={() => {
        if (customKey) setFocus(customKey);
        if (focused && action) action();
      }}
      direction="column"
      width={width}
      className="shrink-0 overflow-hidden"
      css={{ flex: `0 0 ${width}`, maxWidth: width }}
    >
      <div className="relative w-full overflow-hidden" style={{ aspectRatio: '16 / 9' }}>
        <div
          className={`relative h-full w-full overflow-hidden ${cardRoundness} transition-all duration-350 ${
            focused ? 'scale-100' : 'scale-95'
          }`}
        >
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={title}
              className="h-full w-full rounded-[inherit] object-cover"
            />
          ) : (
            <div className="h-full w-full bg-zinc-800" />
          )}
          <CardOutline focused={focused} />
        </div>
      </div>

      <div className="flex min-h-0 w-full scale-95 flex-col justify-center overflow-hidden pt-1">
        <span className="truncate text-[1.5vh] leading-tight">
          <Romanized text={title} />
        </span>
        {subtitle && (
          <span
            className="truncate text-[1.25vh] leading-tight"
            style={{ color: 'var(--color-muted-foreground)' }}
          >
            {subtitle}
          </span>
        )}
      </div>
    </FlexBox>
  );
}

function MusicExtraCard(props: MusicExtraCardProps) {
  return (
    <MusicExtraCardFocusProvider>
      <MusicExtraCardComponent {...props} />
    </MusicExtraCardFocusProvider>
  );
}

export default memo(MusicExtraCard);
