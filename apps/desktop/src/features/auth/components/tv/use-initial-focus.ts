import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect } from 'react';

/** Focuses `focusKey` once the screen is on the page (its focusables register in effects). */
export function useInitialFocus(focusKey: string) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the screen is shown
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setFocus(focusKey));
    return () => window.cancelAnimationFrame(frame);
  }, []);
}
