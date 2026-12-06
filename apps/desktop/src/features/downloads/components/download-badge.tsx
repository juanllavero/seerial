import { AlertCircle, Download } from 'lucide-react';
import { memo } from 'react';
import { useDownloadsStore } from '../catalog';

const RADIUS = 10;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Download icon of the info row: with a ring that fills while any of `keys` is on its way, alone
 * once all that were asked for are on the device.
 */
function DownloadBadge({ keys }: { keys: string[] }) {
  const summary = useDownloadsStore((state) => {
    const entries = keys.map((key) => state.catalog.entries[key]).filter(Boolean);
    if (!entries.length) return 'none';
    if (entries.every((entry) => entry.status === 'done')) return 'done';
    if (entries.every((entry) => entry.status === 'done' || entry.status === 'error')) {
      return 'error';
    }
    // A conversion on the server goes before the download itself
    const total = entries.reduce((sum, entry) => {
      if (entry.status === 'done') return sum + 1;
      const half = entry.quality === 'original' ? 0 : 0.5;
      if (entry.status === 'converting') return sum + entry.progress * 0.5;
      if (entry.status === 'downloading') return sum + half + entry.progress * (1 - half);
      return sum;
    }, 0);
    return String(Math.round((total / entries.length) * 100) / 100);
  });

  if (summary === 'none') return null;
  if (summary === 'error') return <AlertCircle size="2.6dvh" className="text-red-400" />;

  const progress = summary === 'done' ? null : Number(summary);

  return (
    <span className="relative flex size-[3.4dvh] shrink-0 items-center justify-center">
      <Download size="2dvh" className="text-white" />
      {progress !== null && (
        <svg viewBox="0 0 24 24" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r={RADIUS}
            fill="none"
            strokeWidth="2"
            className="stroke-white/20"
          />
          <circle
            cx="12"
            cy="12"
            r={RADIUS}
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
            className="stroke-white transition-all duration-500"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - Math.max(progress, 0.03))}
          />
        </svg>
      )}
    </span>
  );
}

export default memo(DownloadBadge);
