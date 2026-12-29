import { FocusContext, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { type ScrollMode, useAutoScroll } from '@/shared/hooks/use-auto-scroll';
import '@/shared/styles/utils.css';
import { DESKTOP_PADDING_LEFT } from '@seerial/domain';
import { memo, useRef } from 'react';

interface NavigationScrollViewProps {
  children: React.ReactNode;
  className?: string;
  customFocusKey?: string;
  direction?: 'horizontal' | 'vertical';
  style?: React.CSSProperties;
  scrollMode?: ScrollMode;
  focusedElementId?: string;
  /** Child that gets the focus every time it enters the list, instead of the last focused one. */
  preferredChildFocusKey?: string;
  isRestoringFocus?: boolean;
  /** Changes when the children change size, to scroll to the focused one again. */
  layoutKey?: string;
  isFocusBoundary?: boolean;
  focusBoundaryDirections?: ('left' | 'right' | 'up' | 'down')[];
  /** `false` keeps the arrow navigation from entering the list (e.g. off-screen content). */
  focusable?: boolean;
}

const NavigationScrollView = ({
  children,
  className,
  customFocusKey,
  direction = 'horizontal',
  style,
  scrollMode = 'start',
  focusedElementId,
  preferredChildFocusKey,
  isRestoringFocus = true,
  layoutKey,
  isFocusBoundary = false,
  focusBoundaryDirections,
  focusable = true,
}: NavigationScrollViewProps) => {
  const { ref, focusKey } = useFocusable({
    trackChildren: true,
    focusKey: customFocusKey,
    saveLastFocusedChild: !preferredChildFocusKey,
    preferredChildFocusKey,
    isFocusBoundary,
    focusBoundaryDirections,
    focusable,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);

  useAutoScroll({
    scrollMode,
    scrollAxis: direction === 'horizontal' ? 'horizontal' : 'vertical',
    focusedElementId,
    containerRef,
    isRestoringFocus,
    layoutKey,
  });

  return (
    <FocusContext.Provider value={focusKey}>
      <div
        ref={(node) => {
          containerRef.current = node;
          if (ref && node && typeof ref !== 'function') {
            const refObject = ref as React.RefObject<HTMLDivElement | null>;
            refObject.current = node;
          }
        }}
        className={`
          flex h-fit hide-scrollbar
          ${direction === 'horizontal' ? 'flex-row overflow-x-auto overflow-y-hidden' : 'flex-col overflow-y-auto overflow-x-hidden'}
          ${className || ''}
        `}
        style={{
          ...style,
          paddingLeft: direction === 'horizontal' ? DESKTOP_PADDING_LEFT : 0,
          paddingRight: direction === 'horizontal' ? DESKTOP_PADDING_LEFT : 0,
        }}
      >
        {children}
      </div>
    </FocusContext.Provider>
  );
};

export default memo(NavigationScrollView);
