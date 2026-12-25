import { useEffect, useState } from 'react';

/** The position of the player, read often enough to draw with it. Still while it is paused. */
export function useClock(now: () => number, everyMs = 50): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(now()), everyMs);
    return () => window.clearInterval(timer);
  }, [everyMs, now]);
  return time;
}
