import {
  type ArrowPressHandler,
  setFocus,
  useFocusable,
} from '@noriginmedia/norigin-spatial-navigation';
import type { AudioQuality } from '@seerial/domain';
import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { memo, useCallback, useEffect, useRef } from 'react';
import { shallow } from 'zustand/shallow';
import { Romanized } from '@/shared/components/text';
import MarqueeText from '@/shared/components/text/marquee-text';
import { useSettingsStore } from '@/shared/stores';
import AudioFormatBadge from './audio-format-badge';
import CardOutline from './card-outline';
import FlexBox from './flex-box';
import Image from './image';
import { useBadgedImageClass, useCardBadgeClass } from './use-card-badge-class';
import WatchProgressBar from './watch-progress-bar';

const IMAGE_HEIGHT_PERCENTAGE = 0.9;

function parseAspectRatio(aspectRatio: string) {
  if (aspectRatio.includes('/')) {
    const [width, height] = aspectRatio.split('/').map(Number);

    if (Number.isFinite(width) && Number.isFinite(height) && height > 0) {
      return width / height;
    }
  }

  const numericAspectRatio = Number.parseFloat(aspectRatio);

  if (Number.isFinite(numericAspectRatio) && numericAspectRatio > 0) {
    return numericAspectRatio;
  }

  return 1;
}

export interface ReorderingArrows {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/** Round mark in the top right corner of a card. */
const CARD_BADGE_CLASS =
  'flex h-[3.2dvh] min-w-[3.2dvh] items-center justify-center bg-black/80 px-[0.8dvh] font-bold text-[1.7dvh] text-white shadow-md';

interface CardProps {
  imgSrc: string;
  /** Up to 4 server image paths for collection collage. When provided with more than 1 entry, renders a 2×2 grid. */
  collageImages?: string[];
  /** Public-asset fallback used to fill empty collage slots (e.g. '/img/fileNotFound.jpg'). */
  defaultImageSrc?: string;
  aspectRatio?: string;
  width?: string;
  height?: string;
  title?: string;
  subtitle?: string;
  action: () => void;
  onFocus?: () => void;
  onArrowPress?: ArrowPressHandler<unknown>;
  customKey?: string;
  /** The card comes in with a movement (it rises while it fades in) after this many ms. */
  enterDelayMs?: number;
  noInfo?: boolean;
  /** Its width changes while it is shown: it does so with a movement, from its bottom. */
  resizes?: boolean;
  duration?: number;
  timeWatched?: number;
  remainingItems?: number;
  /** Shows a tick instead of the remaining items. */
  watched?: boolean;
  showRemainingItems?: boolean;
  /** Shows the Dolby Atmos logo in the bottom left corner. */
  hasDolbyAtmos?: boolean;
  /** Shows the Lossless or Hi-Res Lossless logo in the same corner, when there is no Atmos one. */
  audioQuality?: AudioQuality | null;
  /** When provided, holding Enter triggers this callback instead of immediate action on press. */
  onLongPress?: () => void;
  /** Activates reorder mode visual treatment (scale + colored border + chevrons). */
  isReordering?: boolean;
  /** Which movement directions are available in reorder mode. */
  reorderingArrows?: ReorderingArrows;
  /** Called when an arrow is pressed while in reorder mode. */
  onReorderMove?: (direction: 'up' | 'down' | 'left' | 'right') => void;
  /** Loads the image before the card is on screen (cards about to be scrolled into view). */
  eagerImage?: boolean;
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: UI card handles multiple interaction modes in one place by design.
function ContentCard({
  imgSrc,
  collageImages,
  defaultImageSrc = '/img/fileNotFound.jpg',
  aspectRatio = '2/3',
  width = 'auto',
  title,
  subtitle,
  action,
  onFocus,
  onArrowPress,
  customKey,
  enterDelayMs,
  noInfo = false,
  resizes = false,
  duration,
  timeWatched,
  remainingItems,
  watched = false,
  showRemainingItems = true,
  hasDolbyAtmos = false,
  audioQuality,
  onLongPress,
  isReordering = false,
  reorderingArrows,
  onReorderMove,
  eagerImage = false,
}: CardProps) {
  const isCollage = collageImages && collageImages.length > 1;
  const mediaAspectRatio = parseAspectRatio(aspectRatio);
  const cardAspectRatio = mediaAspectRatio * IMAGE_HEIGHT_PERCENTAGE;
  const hasWatchProgress = duration !== undefined && timeWatched !== undefined && duration > 0;

  // Keep latest callbacks in refs so the stable wrappers below never need to
  // change identity, even when the parent passes inline arrows every render.
  const actionRef = useRef(action);
  actionRef.current = action;
  const onFocusRef = useRef(onFocus);
  onFocusRef.current = onFocus;
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;
  const onReorderMoveRef = useRef(onReorderMove);
  onReorderMoveRef.current = onReorderMove;
  const onArrowPressRef = useRef(onArrowPress);
  onArrowPressRef.current = onArrowPress;

  const stableAction = useCallback(() => actionRef.current(), []);
  const stableOnFocus = useCallback(() => onFocusRef.current?.(), []);

  // Persists across effect re-runs: set to true when long press fires, reset on next keydown.
  const longPressTriggeredRef = useRef(false);

  // Intercept arrow presses in reorder mode to move the card instead of focus.
  const effectiveArrowPress = useCallback<ArrowPressHandler<unknown>>(
    (direction, props, details) => {
      if (isReordering && onReorderMoveRef.current) {
        const dir = direction.toLowerCase() as 'up' | 'down' | 'left' | 'right';
        onReorderMoveRef.current(dir);
        return false;
      }
      return onArrowPressRef.current ? onArrowPressRef.current(direction, props, details) : true;
    },
    [isReordering],
  );

  const { ref, focused } = useFocusable({
    // When long press is enabled we handle Enter manually via keyboard listeners below.
    onEnterPress: onLongPress ? undefined : stableAction,
    focusKey: customKey,
    onArrowPress: effectiveArrowPress,
  });
  const { cardRoundness } = useSettingsStore(
    (state) => ({
      cardRoundness: state.settings.cardRoundness,
    }),
    shallow,
  );

  const badgeClass = useCardBadgeClass(
    'topRight',
    'top-[calc(0.4dvh+2px)] right-[calc(0.4dvh+2px)]',
  );
  const atmosBadgeClass = useCardBadgeClass(
    'bottomLeft',
    'bottom-[calc(0.4dvh+2px)] left-[calc(0.4dvh+2px)]',
  );

  const hasAudioBadge = hasDolbyAtmos || audioQuality === 'lossless' || audioQuality === 'hi-res';

  const imageClass = useBadgedImageClass(
    watched || (showRemainingItems && !!remainingItems && remainingItems > 0) || hasAudioBadge,
  );

  useEffect(() => {
    if (focused) stableOnFocus();
  }, [focused, stableOnFocus]);

  // Long-press detection: when this card is focused and onLongPress is provided,
  // delay regular action until key release. If held for the delay, fire long press instead.
  useEffect(() => {
    if (!focused || !onLongPress) return;

    let timerId: ReturnType<typeof setTimeout> | null = null;
    // Only a press that started while this card was focused may trigger it. Otherwise
    // the release of an Enter that activated something else (e.g. a dialog button that
    // moved focus back here) would run the card action.
    let pressStartedHere = false;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      pressStartedHere = true;
      // Reset for each new physical key press.
      longPressTriggeredRef.current = false;
      timerId = setTimeout(() => {
        longPressTriggeredRef.current = true;
        onLongPressRef.current?.();
      }, 500);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !pressStartedHere) return;
      pressStartedHere = false;
      if (timerId) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (!longPressTriggeredRef.current) {
        actionRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      if (timerId) clearTimeout(timerId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [focused, onLongPress]);

  // Only its size: the card transition hides the card with its opacity, and it has to come back at once
  const resizeClass = resizes ? ' transition-[width,max-width,flex-basis] duration-300' : '';

  return (
    <FlexBox
      ref={ref}
      data-focus-key={customKey}
      onClick={() => {
        if (customKey) setFocus(customKey);
        if (focused) stableAction();
      }}
      direction="column"
      width={width}
      className={`shrink-0 overflow-hidden${enterDelayMs === undefined ? '' : ' rise'}${resizeClass}`}
      style={
        enterDelayMs === undefined ? undefined : { ['--rise-delay' as string]: `${enterDelayMs}ms` }
      }
      css={{
        flex: width ? `0 0 ${width}` : undefined,
        maxWidth: width,
        aspectRatio: `${cardAspectRatio}`,
        // Not stretched by its row: WebKit kept the stretched height when the width grew
        // (fewer cards per row), and the card lost its aspect ratio until it was remounted
        alignSelf: resizes ? 'flex-end' : 'flex-start',
      }}
    >
      <div className={`${noInfo ? 'h-full' : 'h-[90%]'} relative w-full overflow-hidden`}>
        <div
          // The card transition waits for this to know that the card has grown
          data-card-focused={focused || undefined}
          className={`relative h-full w-full overflow-hidden ${cardRoundness} transition-transform duration-350 ${
            isReordering || focused ? 'transform scale-100' : 'scale-95'
          }`}
        >
          {/* Image */}
          {isCollage ? (
            // <CollageImage
            //   images={collageImages}
            //   defaultSrc={defaultImageSrc}
            //   className={cardRoundness}
            // />
            <Image
              url={collageImages[0]} // TODO: implement actual collage layout instead of just using the first image
              eager={eagerImage}
              fallbackSrc={defaultImageSrc}
              height="100%"
              width="100%"
              tmdbSize="w500"
              className={`h-full w-full rounded-[inherit] ${imageClass}`}
              aspectRatio="auto"
            />
          ) : (
            <Image
              url={imgSrc}
              eager={eagerImage}
              fallbackSrc={defaultImageSrc}
              height="100%"
              width="100%"
              tmdbSize="w500"
              className={`h-full w-full rounded-[inherit] ${imageClass}`}
              aspectRatio="auto"
            />
          )}

          {/* Progress Bar */}
          {hasWatchProgress && <WatchProgressBar duration={duration} timeWatched={timeWatched} />}

          {/* Remaining Items */}
          {!!watched && (
            <div className={`${CARD_BADGE_CLASS} ${badgeClass}`}>
              <Check className="size-[2dvh]" strokeWidth={3} />
            </div>
          )}
          {!watched && showRemainingItems && !!remainingItems && remainingItems > 0 && (
            <div className={`${CARD_BADGE_CLASS} ${badgeClass}`}>{remainingItems}</div>
          )}

          {hasAudioBadge && (
            <div
              className={`flex items-center justify-center text-white ${hasDolbyAtmos ? 'bg-black/60 px-[0.6dvh] py-[0.4dvh]' : ''} ${atmosBadgeClass}`}
            >
              <AudioFormatBadge
                hasDolbyAtmos={hasDolbyAtmos}
                audioQuality={audioQuality}
                height={hasDolbyAtmos ? '1.6dvh' : '1.4dvh'}
                onImage
              />
            </div>
          )}

          <CardOutline focused={focused} reordering={isReordering} />

          {/* Reorder direction arrows */}
          {isReordering && (
            <>
              {reorderingArrows?.up && (
                <div className="absolute inset-x-0 top-2 z-20 flex justify-center">
                  <div className="rounded-full bg-black/70 p-0.5">
                    <ChevronUp className="size-[2dvh] text-white" />
                  </div>
                </div>
              )}
              {reorderingArrows?.down && (
                <div className="absolute inset-x-0 bottom-2 z-20 flex justify-center">
                  <div className="rounded-full bg-black/70 p-0.5">
                    <ChevronDown className="size-[2dvh] text-white" />
                  </div>
                </div>
              )}
              {reorderingArrows?.left && (
                <div className="absolute inset-y-0 left-2 z-20 flex items-center">
                  <div className="rounded-full bg-black/70 p-0.5">
                    <ChevronLeft className="size-[2dvh] text-white" />
                  </div>
                </div>
              )}
              {reorderingArrows?.right && (
                <div className="absolute inset-y-0 right-2 z-20 flex items-center">
                  <div className="rounded-full bg-black/70 p-0.5">
                    <ChevronRight className="size-[2dvh] text-white" />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {!noInfo && (
        <div className="flex scale-95 min-h-0 w-full flex-col justify-center overflow-hidden pt-1">
          {/* Focused: a title that does not fit scrolls instead of being cut */}
          {title &&
            (focused ? (
              <MarqueeText
                text={title}
                className="text-(--foreground) text-[1.5vh] leading-tight"
              />
            ) : (
              <span className="truncate text-[1.5vh] leading-tight">
                <Romanized text={title} />
              </span>
            ))}
          {subtitle && (
            <span
              className="truncate text-[1.25vh] leading-tight"
              style={{ color: 'var(--color-muted-foreground)' }}
            >
              <Romanized text={subtitle} />
            </span>
          )}
        </div>
      )}
    </FlexBox>
  );
}

export default memo(
  ContentCard,
  (prev, next) =>
    prev.imgSrc === next.imgSrc &&
    prev.enterDelayMs === next.enterDelayMs &&
    prev.eagerImage === next.eagerImage &&
    prev.title === next.title &&
    prev.subtitle === next.subtitle &&
    prev.collageImages?.join(',') === next.collageImages?.join(',') &&
    prev.aspectRatio === next.aspectRatio &&
    prev.width === next.width &&
    prev.duration === next.duration &&
    prev.timeWatched === next.timeWatched &&
    prev.watched === next.watched &&
    prev.remainingItems === next.remainingItems &&
    prev.showRemainingItems === next.showRemainingItems &&
    prev.hasDolbyAtmos === next.hasDolbyAtmos &&
    prev.audioQuality === next.audioQuality &&
    prev.noInfo === next.noInfo &&
    prev.defaultImageSrc === next.defaultImageSrc &&
    !prev.onLongPress === !next.onLongPress &&
    prev.isReordering === next.isReordering &&
    prev.reorderingArrows?.up === next.reorderingArrows?.up &&
    prev.reorderingArrows?.down === next.reorderingArrows?.down &&
    prev.reorderingArrows?.left === next.reorderingArrows?.left &&
    prev.reorderingArrows?.right === next.reorderingArrows?.right,
);
