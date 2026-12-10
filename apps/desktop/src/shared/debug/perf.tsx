import { Profiler, type ReactNode } from 'react';

/**
 * Measures of performance, in development only (nothing here runs in the built app): what a
 * transition costs in frames, and which renders of React are slow. They are written to the console.
 */
const FRAME_BUDGET_MS = 34;

/**
 * Watches the frames for `ms` and says how many were late and how late the worst was. A late frame
 * with a slow render of React (see `PerfProfiler`) around it is JavaScript; one without it is the
 * browser painting or compositing.
 */
export function watchFrames(label: string, ms = 1600): void {
  if (!import.meta.env.DEV) return;

  const startedAt = performance.now();
  let last = startedAt;
  let frames = 0;
  let late = 0;
  let worst = 0;
  const lateAt: string[] = [];

  const step = (now: number) => {
    const delta = now - last;
    last = now;
    frames += 1;
    if (delta > FRAME_BUDGET_MS) {
      late += 1;
      lateAt.push(`${Math.round(now - startedAt)}ms (+${Math.round(delta)})`);
    }
    worst = Math.max(worst, delta);

    if (now - startedAt < ms) {
      window.requestAnimationFrame(step);
      return;
    }
    console.info(
      `[perf] ${label}: ${frames} frames, ${late} late (>${FRAME_BUDGET_MS}ms), worst ${Math.round(worst)}ms`,
      lateAt.length ? `late at: ${lateAt.join(', ')}` : '',
    );
  };
  window.requestAnimationFrame(step);
}

/** Logs the renders of what it wraps that take longer than `thresholdMs`. */
export function PerfProfiler({
  id,
  thresholdMs = 8,
  children,
}: {
  id: string;
  thresholdMs?: number;
  children: ReactNode;
}) {
  if (!import.meta.env.DEV) return <>{children}</>;

  return (
    <Profiler
      id={id}
      onRender={(profilerId, phase, actualDuration) => {
        if (actualDuration > thresholdMs) {
          console.info(
            `[perf] render ${profilerId} (${phase}): ${actualDuration.toFixed(1)}ms at ${Math.round(performance.now())}ms`,
          );
        }
      }}
    >
      {children}
    </Profiler>
  );
}
