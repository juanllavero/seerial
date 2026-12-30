import { memo, useLayoutEffect, useRef } from 'react';
import { NavigationScrollView } from '@/shared/components/navigation';
import { scrollSmoothlyTo, stopScrollAnimation } from '@/shared/utils/scroll-follower';
import type { CardSize } from './card-sizes';

interface SectionRowProps {
  rowKey: string;
  title?: string;
  size: CardSize;
  /** The card that has to be in view. */
  selectedIndex: number;
  /** Jumps there instead of scrolling. */
  isInstant: boolean;
  children: React.ReactNode;
}

/** One horizontal list of a collection. Its height is always the same, whatever card is focused. */
function SectionRow({ rowKey, title, size, selectedIndex, isInstant, children }: SectionRowProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Worked out from the sizes and not measured: the cards are still growing and shrinking
  useLayoutEffect(() => {
    const list = ref.current?.querySelector<HTMLElement>('.overflow-x-auto');
    if (!list) return;
    const dvh = window.innerHeight / 100;
    const style = window.getComputedStyle(list);
    const step = size.width * dvh + (Number.parseFloat(style.columnGap) || 0);
    const center =
      Number.parseFloat(style.paddingLeft) + selectedIndex * step + (size.selectedWidth * dvh) / 2;

    const left = Math.max(0, center - list.clientWidth / 2);

    if (isInstant) {
      stopScrollAnimation(list);
      list.scrollLeft = left;
      return;
    }
    // Retargeted while it moves: a run through the list is one movement, not one per card
    // Never more than a card behind: held keys would take the selected one off the screen
    scrollSmoothlyTo(list, 'scrollLeft', left, step);
  }, [selectedIndex, size, isInstant]);

  return (
    <div ref={ref} data-row={rowKey} className="pb-[1.5dvh]">
      {!!title && (
        <div className="truncate pt-[0.5dvh] pl-16 font-bold text-[1.8dvh] text-stone-100/55 uppercase tracking-[0.16em]">
          {title}
        </div>
      )}
      <NavigationScrollView
        direction="horizontal"
        className="z-10 w-full min-w-0 gap-(--card-gap) pt-[0.6dvh]"
      >
        {/* Holds the height of the list while its cards are small */}
        <div
          aria-hidden="true"
          className="-mr-(--card-gap) w-0 shrink-0"
          style={{ height: `${size.listHeight ?? size.selectedWidth / size.ratio}dvh` }}
        />
        {children}
        {/* The room the last card needs to grow, there before it does: the list never stops short */}
        <div
          aria-hidden="true"
          className="-ml-(--card-gap) shrink-0"
          style={{ width: `${size.selectedWidth - size.width}dvh`, height: 1 }}
        />
      </NavigationScrollView>
    </div>
  );
}

export default memo(SectionRow);
