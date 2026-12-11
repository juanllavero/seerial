import { setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Subtitle from '@/shared/components/text/subtitle';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationFocusKeys } from '@/shared/navigation/constants';

const FOCUS_KEY = 'album-description';
/** Part of the visible text that each press of up or down moves */
const SCROLL_STEP = 0.6;

interface DescriptionOverlayProps {
  title: string;
  text: string;
  onClose: () => void;
}

/** Whole description of an album over the page. Up and down scroll it; back or Enter close it. */
function DescriptionOverlay({ title, text, onClose }: DescriptionOverlayProps) {
  const textRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    onClose();
    requestAnimationFrame(() => setFocus(NavigationFocusKeys.details.descriptionButton));
  }, [onClose]);

  const { ref } = useFocusable({
    focusKey: FOCUS_KEY,
    onEnterPress: close,
    // The page behind stays out of reach
    onArrowPress: (direction) => {
      const element = textRef.current;
      if (element && (direction === 'up' || direction === 'down')) {
        const step = element.clientHeight * SCROLL_STEP;
        element.scrollBy({ top: direction === 'up' ? -step : step, behavior: 'smooth' });
      }
      return false;
    },
  });

  useEffect(() => {
    setFocus(FOCUS_KEY);
  }, []);

  useKeyboardBack({
    enabled: true,
    navigateOnBack: false,
    capture: true,
    stopPropagation: true,
    preAction: close,
  });

  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: keys come from the spatial navigation
    // biome-ignore lint/a11y/useKeyWithClickEvents: keys come from the spatial navigation
    <div
      ref={ref}
      className="fixed inset-0 z-100 flex flex-col items-center justify-center bg-black/85"
      onClick={close}
    >
      <div className="flex w-[100dvh] max-w-[80vw] flex-col gap-[3dvh]">
        <Subtitle className="line-clamp-2">{title}</Subtitle>
        <div
          ref={textRef}
          className="hide-scrollbar max-h-[65dvh] overflow-y-auto whitespace-pre-line font-medium text-[1.9vh] text-neutral-200"
        >
          {text}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default memo(DescriptionOverlay);
