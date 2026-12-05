import { isWatchProgressVisible } from '@/shared/utils/watch-progress';

interface WatchProgressBarProps {
  duration: number;
  timeWatched: number;
  /** Shows any progress, also the one too small to count as started elsewhere */
  showAny?: boolean;
}

function WatchProgressBar({ duration, timeWatched, showAny }: WatchProgressBarProps) {
  const watchedMinutes = timeWatched / 60;
  const watchProgress = Math.min((watchedMinutes / duration) * 100, 100);

  if (!(watchProgress > 0) || (!showAny && !isWatchProgressVisible(duration, timeWatched))) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-5 bottom-3 left-5 rounded-full p-1"
    >
      <div className="h-3 w-full overflow-hidden rounded-full bg-stone-950">
        <div
          className="h-full rounded-full bg-app-color" // A few seconds must still be seen
          style={{ width: `${Math.max(watchProgress, 3)}%` }}
        />
      </div>
    </div>
  );
}

export default WatchProgressBar;
