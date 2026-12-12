import { setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo } from 'react';
import FlexBox from '@/shared/components/ui/flex-box';
import { getImageSrc } from '@/shared/images/image-source';
import { MusicExtraCardFocusProvider, useMusicExtraCardFocus } from './music-extra-card-context';

interface MusicExtraCardProps {
  thumbnailSrc?: string;
  title: string;
  subtitle?: string;
  customKey: string;
  width?: string;
  onFocus?: () => void;
  action?: () => void;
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
  onArrowPress,
}: MusicExtraCardProps) {
  const { ref, focused } = useFocusable({
    focusKey: customKey,
    onEnterPress: action,
    onArrowPress,
    onFocus: () => {
      setFocusedKey(customKey);
      onFocus?.();
    },
  });

  const { setFocusedKey } = useMusicExtraCardFocus();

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
      <div className="relative w-full overflow-hidden rounded-md" style={{ aspectRatio: '16 / 9' }}>
        <div
          className={`h-full w-full rounded-md border-2 border-transparent transition-all duration-350 ${
            focused ? 'scale-100 border-white' : 'scale-95'
          }`}
        >
          {thumbnail ? (
            <img src={thumbnail} alt={title} className="h-full w-full rounded-md object-cover" />
          ) : (
            <div className="h-full w-full rounded-md bg-zinc-800" />
          )}
        </div>
      </div>

      <div className="flex min-h-0 w-full scale-95 flex-col justify-center overflow-hidden pt-1">
        <span className="truncate text-[1.5vh] leading-tight">{title}</span>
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
