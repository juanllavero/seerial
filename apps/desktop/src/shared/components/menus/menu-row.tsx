import { Check } from 'lucide-react';
import { NavigationButton } from '@/shared/components/navigation';
import { Romanized } from '@/shared/components/text';
import { getMenuRows } from './wrap-menu-focus';

function findScrollList(element: HTMLElement) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = window.getComputedStyle(parent);
    if (overflowY === 'auto' || overflowY === 'scroll') {
      return parent;
    }
  }

  return null;
}

/**
 * Keeps the focused row visible: spatial navigation does not scroll by itself.
 * `scrollIntoView` is not used because it also scrolls the whole interface behind the menu.
 */
export function scrollFocusedRowIntoView(focusKey: string) {
  const row = document.querySelector<HTMLElement>(`[data-focus-key="${focusKey}"]`);
  const list = row && findScrollList(row);
  if (!row || !list) {
    return;
  }

  // What is above the first row (the title of its section) is seen too
  if (getMenuRows(row)[0] === row) {
    list.scrollTop = 0;
    return;
  }

  const padding = Number.parseFloat(window.getComputedStyle(list).scrollPaddingTop) || 0;
  const rowRect = row.getBoundingClientRect();
  const listRect = list.getBoundingClientRect();
  const above = rowRect.top - (listRect.top + padding);
  const below = rowRect.bottom - (listRect.bottom - padding);

  if (above < 0) {
    list.scrollTop += above;
  } else if (below > 0) {
    list.scrollTop += below;
  }
}

/** The look of every menu of the app lives in this file, so they all change together. */

/** Dimmed layer behind a menu: what is behind is still seen. The z-index is up to each menu. */
export const MENU_BACKDROP_CLASS = 'fixed inset-0 bg-black/40';

/** The floating panel of a menu. With a <LiquidGlass /> inside, its edges bend what is behind. */
export const MENU_PANEL_CLASS = 'liquid-glass flex flex-col overflow-hidden rounded-[2.6dvh]';

/** The scrolling list of rows inside a panel. The scrollbar is hidden: focus and wheel scroll it. */
export const MENU_LIST_CLASS =
  'min-h-0 overflow-y-auto overscroll-contain scroll-py-[0.9dvh] p-[0.9dvh] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/** Shared look of the rows of the menus. */
export const MENU_ROW_CLASS =
  'mb-[0.4dvh] h-auto max-h-none w-full shrink-0 justify-start whitespace-normal rounded-[1.4dvh] px-[1.8dvh] py-[1.4dvh] text-left last:mb-0';

/** Title of a menu, with an optional line of help under it. */
export function MenuHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="px-[2.7dvh] pt-[2.2dvh] pb-[0.8dvh]">
      <div className="truncate font-bold text-[2.4dvh] text-white leading-tight tracking-tight">
        <Romanized text={title} />
      </div>
      {!!hint && <div className="mt-[0.5dvh] text-[1.5dvh] text-white/70">{hint}</div>}
    </div>
  );
}

/** A selectable row of a menu: an option, a track, an action. */
export default function MenuRow({
  focusKey,
  label,
  detail,
  badges = [],
  trailing,
  isSelected = false,
  isMoving = false,
  onClick,
  onLongPress,
  onArrowPress,
}: {
  focusKey: string;
  label: string;
  detail?: string;
  badges?: string[];
  /** Content at the right end of the row */
  trailing?: React.ReactNode;
  /** Marks the current choice with a check */
  isSelected?: boolean;
  /** The row is being moved to another place of the list */
  isMoving?: boolean;
  onClick: () => void;
  onLongPress?: () => void;
  onArrowPress?: (direction: string) => boolean | undefined;
}) {
  return (
    <NavigationButton
      menu
      selected={isSelected}
      customKey={focusKey}
      className={`${MENU_ROW_CLASS} ${isMoving ? '-outline-offset-2 outline-2 outline-(--app-color)' : ''}`}
      onClick={onClick}
      onLongPress={onLongPress}
      onArrowPress={onArrowPress}
      onFocus={() => scrollFocusedRowIntoView(focusKey)}
    >
      {/* divs: a global rule colours every span, which would not follow the focus colour */}
      <div className="flex w-full items-center gap-[1.6dvh]">
        <div className="min-w-0 flex-1">
          <div className="block font-semibold text-[1.9dvh] leading-snug">
            <Romanized text={label} />
          </div>
          {!!detail && (
            <div className="wrap-break-word mt-[0.3dvh] block text-[1.6dvh] text-white/70 leading-snug">
              <Romanized text={detail} />
            </div>
          )}
        </div>
        {badges.map((badge) => (
          <div
            key={badge}
            className="shrink-0 rounded-[0.5dvh] border border-white/32 px-[0.8dvh] py-[0.2dvh] font-semibold text-[1.4dvh] text-white uppercase tracking-wide"
          >
            {badge}
          </div>
        ))}
        {!!trailing && <div className="flex shrink-0 items-center">{trailing}</div>}
        {!!isSelected && (
          <Check className="size-[2.4dvh] shrink-0 text-app-color" strokeWidth={2.5} />
        )}
      </div>
    </NavigationButton>
  );
}
