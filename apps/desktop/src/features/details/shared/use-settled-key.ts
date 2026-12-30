import { useLayoutEffect, useRef, useState } from 'react';

/** Moves closer than this are a run through the list. */
const RAPID_MS = 250;
/** Time on a card, at the end of a run, before it counts as chosen. */
const SETTLE_MS = 200;

/**
 * The key the focus rests on. A single move gives it at once; while moving fast it stays behind
 * until the focus stops, so the cards gone through do not start to grow.
 */
export function useSettledKey(key: string | undefined): string | undefined {
  const [settled, setSettled] = useState(key);
  const lastMoveRef = useRef(0);

  useLayoutEffect(() => {
    const now = performance.now();
    const isRapid = now - lastMoveRef.current < RAPID_MS;
    lastMoveRef.current = now;
    if (!isRapid) {
      setSettled(key);
      return;
    }
    const timer = window.setTimeout(() => setSettled(key), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [key]);

  return settled;
}
