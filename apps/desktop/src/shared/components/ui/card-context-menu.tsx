import { FocusContext, setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useRef } from 'react';
import LiquidGlass from '@/shared/components/glass/liquid-glass';
import MenuRow, {
  MENU_BACKDROP_CLASS,
  MENU_LIST_CLASS,
  MENU_PANEL_CLASS,
  MenuHeader,
  scrollFocusedRowIntoView,
} from '@/shared/components/menus/menu-row';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationContainer } from '../navigation';

export interface ContextMenuItem {
  /** Identifies the row when the list can change its order */
  id?: string;
  label: string;
  action: () => void;
  /** Second line, under the label */
  detail?: string;
  /** Content at the right of the row */
  trailing?: React.ReactNode;
}

const MENU_FOCUS_KEY = 'CARD_CONTEXT_MENU';

// By id when there is one, so the focus goes with a row that moves
const getItemFocusKey = (item: ContextMenuItem | undefined, index: number) =>
  `${MENU_FOCUS_KEY}_ITEM_${item?.id ?? index}`;

/**
 * Lets the rows (which need an `id`) be reordered: holding one picks it up, up and down move it,
 * and Enter or Back drop it.
 */
interface ContextMenuReorder {
  movingId: string | null;
  onStart: (id: string) => void;
  onMove: (direction: 'up' | 'down') => void;
  onEnd: () => void;
}

interface CardContextMenuProps {
  title?: string;
  items: ContextMenuItem[];
  onClose: () => void;
  /** Focus key to restore when the menu closes. */
  previousFocusKey?: string;
  /** A wider menu, for long names */
  wide?: boolean;
  /** Line of help under the title */
  hint?: string;
  reorder?: ContextMenuReorder;
}

function CardContextMenu({
  title,
  items,
  onClose,
  previousFocusKey,
  wide,
  hint,
  reorder,
}: CardContextMenuProps) {
  const firstItemFocusKey = getItemFocusKey(items[0], 0);
  const initialFocusKeyRef = useRef(firstItemFocusKey);
  const { ref, focusKey } = useFocusable({
    focusKey: MENU_FOCUS_KEY,
    trackChildren: true,
    isFocusBoundary: true,
    preferredChildFocusKey: firstItemFocusKey,
  });

  const movingId = reorder?.movingId ?? null;
  const movingIndex = movingId === null ? -1 : items.findIndex((item) => item.id === movingId);
  useEffect(() => {
    if (movingIndex !== -1) scrollFocusedRowIntoView(`${MENU_FOCUS_KEY}_ITEM_${movingId}`);
  }, [movingId, movingIndex]);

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

    setFocus(initialFocusKeyRef.current);

    window.addEventListener('keydown', blockRepeatEnter, { capture: true });
    return () => window.removeEventListener('keydown', blockRepeatEnter, { capture: true });
  }, []);

  const handleClose = () => {
    if (movingId !== null) reorder?.onEnd();
    onClose();
    if (previousFocusKey) {
      setFocus(previousFocusKey);
    }
  };

  useKeyboardBack({
    // While a row is being moved, Back drops it and the menu stays
    preAction: movingId === null ? handleClose : reorder?.onEnd,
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
          <LiquidGlass />
          {!!title && <MenuHeader title={title} hint={hint} />}
          <NavigationContainer
            focusBoundaryDirections={['up', 'down', 'left', 'right']}
            isFocusBoundary
            className={MENU_LIST_CLASS}
          >
            {items.map((item, index) => {
              const select = () => {
                if (movingId !== null) {
                  reorder?.onEnd();
                  return;
                }
                item.action();
                handleClose();
              };
              const { id } = item;
              const isMoving = id !== undefined && id === movingId;

              return (
                <MenuRow
                  key={id ?? `${item.label}_${index}`}
                  focusKey={getItemFocusKey(item, index)}
                  label={item.label}
                  detail={item.detail}
                  trailing={
                    isMoving ? (
                      <div className="flex items-center gap-[0.6dvh]">
                        <ChevronUp className={`size-[2.4dvh] ${index > 0 ? '' : 'opacity-25'}`} />
                        <ChevronDown
                          className={`size-[2.4dvh] ${index < items.length - 1 ? '' : 'opacity-25'}`}
                        />
                      </div>
                    ) : (
                      item.trailing
                    )
                  }
                  isMoving={isMoving}
                  onClick={select}
                  onLongPress={
                    reorder && id !== undefined && movingId === null
                      ? () => reorder.onStart(id)
                      : undefined
                  }
                  onArrowPress={
                    isMoving
                      ? (direction) => {
                          if (direction === 'up' || direction === 'down')
                            reorder?.onMove(direction);
                          return false;
                        }
                      : undefined
                  }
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
