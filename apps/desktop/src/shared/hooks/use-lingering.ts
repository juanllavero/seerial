import { useEffect, useState } from 'react';

/** True while `wanted` is true, and for `ms` after it stops being: the time to leave. */
export function useLingering(wanted: boolean, ms: number): boolean {
  const [previous, setPrevious] = useState(wanted);
  const [lingering, setLingering] = useState(false);
  if (previous !== wanted) {
    setPrevious(wanted);
    setLingering(!wanted);
  }

  useEffect(() => {
    if (!lingering) return;
    const timer = setTimeout(() => setLingering(false), ms);
    return () => clearTimeout(timer);
  }, [lingering, ms]);

  return wanted || lingering;
}
