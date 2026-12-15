import { FocusContext, setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect } from 'react';
import { Romanized } from '@/shared/components/text';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationContainer } from '../navigation';
import NavigationButton from '../navigation/navigation-button';

export interface ContextMenuItem {
  label: string;
  action: () => void;
  /** Second line, under the label. With it (or `trailing`) the item is a two-line row. */
  detail?: string;
  /** Content at the right of the row */
  trailing?: React.ReactNode;
}

const MENU_FOCUS_KEY = 'CARD_CONTEXT_MENU';

interface CardContextMenuProps {
  title?: string;
  items: ContextMenuItem[];
  onClose: () => void;
  /** Focus key to restore when the menu closes. */
  previousFocusKey?: string;
  /** A wider menu, for long names */
  wide?: boolean;
}

interface DetailedItemProps {
  item: ContextMenuItem;
  focusKey: string;
  onSelect: () => void;
}

function DetailedItem({ item, focusKey, onSelect }: DetailedItemProps) {
  const { ref, focused } = useFocusable({ focusKey, onEnterPress: onSelect });

  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type="button"
      data-focus-key={focusKey}
      onClick={onSelect}
      className={`flex w-full items-center justify-between gap-6 rounded-2xl px-6 py-3 text-left transition-colors ${
        focused ? 'bg-white text-black' : 'bg-transparent text-white hover:bg-white/10'
      }`}
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-[2.2vh] font-medium">
          <Romanized text={item.label} />
        </span>
        {item.detail && (
          <span className={`truncate text-[1.8vh] ${focused ? 'text-black/60' : 'text-white/60'}`}>
            <Romanized text={item.detail} />
          </span>
        )}
      </span>
      {item.trailing && <span className="flex shrink-0 items-center">{item.trailing}</span>}
    </button>
  );
}

function CardContextMenu({ title, items, onClose, previousFocusKey, wide }: CardContextMenuProps) {
  const { ref, focusKey } = useFocusable({
    focusKey: MENU_FOCUS_KEY,
    trackChildren: true,
    isFocusBoundary: true,
    preferredChildFocusKey: `${MENU_FOCUS_KEY}_ITEM_0`,
  });

  // When the menu opens the user may still be holding Enter (long press).
  // Block repeat keydown events for Enter at the capture phase so neither
  // Norigin nor the item's onKeyDown handler fires until the key is released.
  useEffect(() => {
    const blockRepeatEnter = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && e.repeat) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    setFocus(`${MENU_FOCUS_KEY}_ITEM_0`);

    window.addEventListener('keydown', blockRepeatEnter, { capture: true });
    return () => window.removeEventListener('keydown', blockRepeatEnter, { capture: true });
  }, []);

  const handleClose = () => {
    onClose();
    if (previousFocusKey) {
      setFocus(previousFocusKey);
    }
  };

  useKeyboardBack({
    preAction: handleClose,
    navigateOnBack: false,
    capture: true,
  });

  return (
    // biome-ignore lint/a11y/useSemanticElements: fullscreen overlay cannot be a native button because it contains interactive descendants
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClose();
        }
      }}
      role="button"
      tabIndex={0}
    >
      <FocusContext.Provider value={focusKey}>
        <div
          ref={ref as React.Ref<HTMLDivElement>}
          className={`${wide ? 'w-[90dvh] max-w-[90vw]' : 'min-w-[38dvh] max-w-[50dvh]'} rounded-xl border border-white/20 bg-neutral-950 p-2 shadow-2xl`}
        >
          {title && (
            <div className="truncate border-b border-white/10 px-5 py-2 text-[2.4vh] font-medium text-white/50">
              <Romanized text={title} />
            </div>
          )}
          <NavigationContainer
            focusBoundaryDirections={['up', 'down', 'left', 'right']}
            isFocusBoundary
            className="flex max-h-[45dvh] flex-col gap-1 overflow-y-auto scroll-py-2 p-2"
          >
            {items.map((item, index) => {
              const select = () => {
                item.action();
                handleClose();
              };
              const itemKey = `${MENU_FOCUS_KEY}_ITEM_${index}`;

              return item.detail || item.trailing ? (
                <DetailedItem
                  key={`${item.label}_${index}`}
                  item={item}
                  focusKey={itemKey}
                  onSelect={select}
                />
              ) : (
                <NavigationButton
                  key={item.label}
                  text={item.label}
                  variant="ghost"
                  customKey={itemKey}
                  onClick={select}
                />
              );
            })}
          </NavigationContainer>
        </div>
      </FocusContext.Provider>
    </div>
  );
}

export default CardContextMenu;
