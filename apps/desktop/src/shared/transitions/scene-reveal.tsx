import { type ReactNode, useEffect, useRef, useState } from 'react';
import { HOME_TRANSITION } from './home-to-details';
import { useScene } from './scene-context';

interface TransitionRevealProps {
  children: ReactNode;
  /** Forces the state: by default it is open in the details and closed in the home. */
  open?: boolean;
  /** The content takes the whole width (default: only what it needs). */
  fullWidth?: boolean;
  /** Pulls the next element back while collapsed: the space of the gap that the content brings. */
  collapsedMargin?: string;
}

/**
 * Content that only one of the modes of the scene has: collapsed (no height, transparent) in the
 * other one, and opened or closed with a movement when the mode changes. Content that is there from
 * the start (a page opened directly) is open with no movement. Once open it adds no box at all.
 */
export function TransitionReveal({
  children,
  open,
  fullWidth = false,
  collapsedMargin,
}: TransitionRevealProps) {
  const scene = useScene();
  const target = open ?? scene?.mode === 'details';

  // A change is animated one frame later, so the previous state has been painted
  const [isOpen, setIsOpen] = useState(() => target && !scene?.transitioning);
  const [settled, setSettled] = useState(isOpen);
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  useEffect(() => {
    if (target === isOpenRef.current) return;
    setSettled(false);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = window.requestAnimationFrame(() => {
      setIsOpen(target);
      // Open for good: the box is gone and nothing is clipped (focus rings of the buttons)
      timer = setTimeout(() => setSettled(true), HOME_TRANSITION.infoMs);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [target]);

  const isAnimated = !!scene && !(isOpen && settled && target);
  // The same curve as the block it is in, which moves at the same time (useBottomShift)
  const ease = scene?.mode === 'home' ? HOME_TRANSITION.returnEase : HOME_TRANSITION.ease;
  const timing = `${HOME_TRANSITION.infoMs}ms ${ease}`;

  // Same elements in both cases: the content never remounts when it settles
  return (
    <div
      style={
        isAnimated
          ? {
              display: 'grid',
              gridTemplateRows: isOpen ? '1fr' : '0fr',
              justifyItems: 'start',
              width: '100%',
              opacity: isOpen ? 1 : 0,
              marginTop: isOpen ? 0 : collapsedMargin,
              transition: `grid-template-rows ${timing}, opacity ${timing}, margin-top ${timing}`,
            }
          : { display: 'contents' }
      }
    >
      <div
        style={
          isAnimated
            ? {
                minHeight: 0,
                minWidth: 0,
                overflow: 'hidden',
                width: fullWidth ? '100%' : undefined,
              }
            : { display: 'contents' }
        }
      >
        {children}
      </div>
    </div>
  );
}
