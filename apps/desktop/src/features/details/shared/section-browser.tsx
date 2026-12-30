import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CardSize } from './card-sizes';
import SectionRow from './section-row';
import { useSettledKey } from './use-settled-key';

export interface BrowserCardHandlers {
  onFocus: () => void;
  onArrowPress: (direction: string) => boolean;
}

export interface BrowserItem {
  focusKey: string;
  /** About the card, shown under the lists while it has the focus. */
  info: React.ReactNode;
  render: (handlers: BrowserCardHandlers, isSelected: boolean) => React.ReactNode;
}

export interface BrowserRow {
  key: string;
  title?: string;
  size: CardSize;
  items: BrowserItem[];
}

export interface BrowserSection {
  key: string;
  title: string;
  rows: BrowserRow[];
}

interface SectionBrowserProps {
  header: React.ReactNode;
  sections: BrowserSection[];
  /** `false` while the page is not the one on screen. */
  isActive?: boolean;
  /** Focused when the page is shown, instead of the first card (coming back to it). */
  initialFocusKey?: string;
  /** Some content is still to come: the initial card may be in it. */
  isLoading?: boolean;
  /** Going up from the first list. Without it the focus stays. */
  onExitUp?: () => void;
  className?: string;
}

const hasItem = (row: BrowserRow, focusKey: string | undefined) =>
  row.items.some((item) => item.focusKey === focusKey);

/**
 * The lists of a collection: the names of the sections on the left, the lists of the current one on
 * the right and, under them, what there is about the focused card. The names take no focus: up and
 * down go from list to list, and from the first or last one of a section to the next section.
 */
function SectionBrowser({
  header,
  sections,
  isActive = true,
  initialFocusKey,
  isLoading = false,
  onExitUp,
  className,
}: SectionBrowserProps) {
  const [activeKey, setActiveKey] = useState<string>();
  const [focusedKey, setFocusedKey] = useState<string>();
  // The card a list jumps to with no movement: the first one focused in it
  const [jumpKey, setJumpKey] = useState(initialFocusKey);
  const [hasSwitched, setHasSwitched] = useState(false);
  const rememberedRef = useRef(new Map<string, string>());
  const hasFocusedRef = useRef(false);
  const rowsRef = useRef<HTMLDivElement>(null);

  // Every list of every section, in the order up and down go through them
  const rows = sections.flatMap((section) => section.rows.map((row) => ({ section, row })));
  const active =
    rows.find(({ row }) => row.key === activeKey) ??
    rows.find(({ row }) => hasItem(row, initialFocusKey)) ??
    rows[0];
  const activeIndex = active ? rows.indexOf(active) : -1;
  const listFocusKey = focusedKey ?? jumpKey;
  const focusedItem =
    active?.row.items.find((item) => item.focusKey === listFocusKey) ?? active?.row.items[0];

  // The card that is shown big: none while running through the list
  const settledKey = useSettledKey(focusedItem?.focusKey);

  const showRow = (row: BrowserRow) => {
    const remembered = rememberedRef.current.get(row.key);
    const focusKey = hasItem(row, remembered) ? remembered : row.items[0]?.focusKey;
    setActiveKey(row.key);
    setFocusedKey(focusKey);
    setJumpKey(focusKey);
    if (focusKey) window.requestAnimationFrame(() => setFocus(focusKey));
  };

  // The cards keep the handlers of their first render: what they use is read from a ref
  const stateRef = useRef({ rows, activeIndex, showRow, onExitUp });
  stateRef.current = { rows, activeIndex, showRow, onExitUp };

  const handleArrow = (direction: string) => {
    if (direction !== 'up' && direction !== 'down') return true;
    const state = stateRef.current;
    const target = state.rows[state.activeIndex + (direction === 'up' ? -1 : 1)];
    if (target) {
      setHasSwitched(true);
      state.showRow(target.row);
    } else if (direction === 'up') {
      state.onExitUp?.();
    }
    return false;
  };

  useEffect(() => {
    if (!isActive) {
      hasFocusedRef.current = false;
      return;
    }
    if (hasFocusedRef.current || (initialFocusKey && isLoading)) return;

    const allRows = sections.flatMap((section) => section.rows);
    const row = allRows.find((candidate) => hasItem(candidate, initialFocusKey)) ?? allRows[0];
    if (!row) return;
    const focusKey = hasItem(row, initialFocusKey)
      ? (initialFocusKey as string)
      : row.items[0].focusKey;

    hasFocusedRef.current = true;
    setActiveKey(row.key);
    setFocusedKey(focusKey);
    setJumpKey(focusKey);
    // Not cancelled when the sections change: the focus is given once
    window.requestAnimationFrame(() => setFocus(focusKey));
  }, [isActive, isLoading, initialFocusKey, sections]);

  // The list with the focus goes to the top of the space for the lists
  const activeRowKey = active?.row.key;
  const activeSectionKey = active?.section.key;
  const scrolledSectionRef = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    const container = rowsRef.current;
    const row = container?.querySelector<HTMLElement>(`[data-row="${activeRowKey}"]`);
    if (!container || !row) return;
    // With no movement when the section has just appeared
    const isSameSection = scrolledSectionRef.current === activeSectionKey;
    scrolledSectionRef.current = activeSectionKey;
    container.scrollTo({ top: row.offsetTop, behavior: isSameSection ? 'smooth' : 'auto' });
  }, [activeRowKey, activeSectionKey]);

  return (
    <div className={`flex h-dvh w-dvw flex-col overflow-hidden ${className ?? ''}`}>
      <div className="h-[32dvh] shrink-0 px-[6.3vw] pt-[7dvh]">{header}</div>

      <div className="flex min-h-0 w-full flex-1">
        <ul className="m-0 flex w-[calc(25vw-4rem)] shrink-0 list-none flex-col gap-[3dvh] p-0 pt-[7dvh] pl-[calc(6.3vw+2.4dvh)]">
          {sections.map((section) => {
            const isCurrent = section === active?.section;
            return (
              <li
                key={section.key}
                aria-current={isCurrent || undefined}
                className={`relative font-bold text-[2.1dvh] uppercase leading-tight tracking-[0.16em] transition-colors duration-300 ${
                  isCurrent ? 'text-stone-100' : 'text-stone-100/45'
                }`}
              >
                {isCurrent && (
                  <div className="-left-[2.4dvh] absolute top-[0.9dvh] size-[0.8dvh] rounded-full bg-current" />
                )}
                {/* For the mouse only: the arrows never stop on the names */}
                <button
                  type="button"
                  tabIndex={-1}
                  className="cursor-pointer text-left uppercase tracking-[inherit]"
                  onClick={() => {
                    setHasSwitched(true);
                    showRow(section.rows[0]);
                  }}
                >
                  {section.title}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex min-w-0 flex-1 flex-col gap-[2dvh] pb-[3dvh]">
          {active && (
            <div
              key={active.section.key}
              ref={rowsRef}
              className={`relative min-h-0 overflow-hidden ${hasSwitched ? 'rise' : ''}`}
            >
              {active.section.rows.map((row) => {
                const isActiveRow = row === active.row;
                const rowFocusKey = isActiveRow ? listFocusKey : rememberedRef.current.get(row.key);

                return (
                  <SectionRow
                    key={row.key}
                    rowKey={row.key}
                    title={row.title}
                    size={row.size}
                    selectedIndex={Math.max(
                      0,
                      row.items.findIndex((item) => item.focusKey === rowFocusKey),
                    )}
                    isInstant={listFocusKey === jumpKey}
                  >
                    {row.items.map((item) => (
                      <div key={item.focusKey} className="contents">
                        {item.render(
                          {
                            onFocus: () => {
                              rememberedRef.current.set(row.key, item.focusKey);
                              setFocusedKey(item.focusKey);
                            },
                            onArrowPress: handleArrow,
                          },
                          isActiveRow && item === focusedItem && item.focusKey === settledKey,
                        )}
                      </div>
                    ))}
                  </SectionRow>
                );
              })}
            </div>
          )}
          <div className="shrink-0">{focusedItem?.info}</div>
        </div>
      </div>
    </div>
  );
}

export default memo(SectionBrowser);
