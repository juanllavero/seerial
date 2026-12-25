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

/** Dimmed, blurred layer behind a menu. The z-index is up to each menu. */
export const MENU_BACKDROP_CLASS = 'fixed inset-0 bg-black/55 backdrop-blur-[0.6dvh]';

/** The floating panel of a menu: frosted glass, one hairline border and a soft shadow. */
export const MENU_PANEL_CLASS =
  'flex flex-col overflow-hidden rounded-[2.8dvh] border border-white/10 bg-neutral-900/80 shadow-[0_3dvh_9dvh_rgba(0,0,0,0.55)] backdrop-blur-2xl';

/** The scrolling list of rows inside a panel. The scrollbar is hidden: focus and wheel scroll it. */
export const MENU_LIST_CLASS =
  'min-h-0 overflow-y-auto overscroll-contain scroll-py-[1.2dvh] p-[1.2dvh] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

/** Shared look of the rows of the menus. */
export const MENU_ROW_CLASS =
  'mb-[0.4dvh] h-auto max-h-none w-full shrink-0 justify-start whitespace-normal rounded-[1.8dvh] px-[2dvh] py-[1.4dvh] text-left last:mb-0';

/** Title of a menu, with an optional line of help under it. */
export function MenuHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="px-[3dvh] pt-[2.6dvh] pb-[1dvh]">
      <div className="truncate font-semibold text-[2.4dvh] text-white leading-tight tracking-tight">
        <Romanized text={title} />
      </div>
      {!!hint && <div className="mt-[0.5dvh] text-[1.5dvh] text-white/50">{hint}</div>}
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
          <div className="block font-medium text-[2dvh] leading-snug">
            <Romanized text={label} />
          </div>
          {!!detail && (
            <div className="wrap-break-word mt-[0.3dvh] block text-[1.6dvh] text-white/55 leading-snug">
              <Romanized text={detail} />
            </div>
          )}
        </div>
        {badges.map((badge) => (
          <div
            key={badge}
            className="shrink-0 rounded-full bg-white/10 px-[1dvh] py-[0.3dvh] font-medium text-[1.3dvh] text-white/80 uppercase tracking-wide"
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
