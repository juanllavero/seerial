import { FocusContext, setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect } from 'react';
import MenuRow, {
  MENU_BACKDROP_CLASS,
  MENU_LIST_CLASS,
  MENU_PANEL_CLASS,
  MenuHeader,
} from '@/shared/components/menus/menu-row';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationContainer } from '../navigation';

export interface ContextMenuItem {
  label: string;
  action: () => void;
  /** Second line, under the label */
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
      className={`${MENU_BACKDROP_CLASS} z-50 flex items-center justify-center`}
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
          className={`${MENU_PANEL_CLASS} max-h-[72dvh] ${wide ? 'w-[min(80dvh,90vw)]' : 'w-[min(46dvh,90vw)]'}`}
        >
          {!!title && <MenuHeader title={title} />}
          <NavigationContainer
            focusBoundaryDirections={['up', 'down', 'left', 'right']}
            isFocusBoundary
            className={MENU_LIST_CLASS}
          >
            {items.map((item, index) => {
              const select = () => {
                item.action();
                handleClose();
              };

              return (
                <MenuRow
                  key={`${item.label}_${index}`}
                  focusKey={`${MENU_FOCUS_KEY}_ITEM_${index}`}
                  label={item.label}
                  detail={item.detail}
                  trailing={item.trailing}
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
