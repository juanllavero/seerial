import type { AudioQuality } from '@seerial/domain';
import { memo } from 'react';
import DolbyAtmosBadge from './dolby-atmos-badge';

const LABELS = { lossless: 'Lossless', 'hi-res': 'Hi-Res Lossless' } as const;

interface AudioFormatBadgeProps {
  hasDolbyAtmos?: boolean;
  audioQuality?: AudioQuality | null;
  className?: string;
  /** Logo height, the same value the Dolby Atmos logo takes. */
  height: string;
}

/** The logo of the best format to announce: Dolby Atmos, Hi-Res Lossless or Lossless. */
function AudioFormatBadge({
  hasDolbyAtmos,
  audioQuality,
  className = '',
  height,
}: AudioFormatBadgeProps) {
  if (hasDolbyAtmos) return <DolbyAtmosBadge className={className} height={height} />;
  if (audioQuality !== 'lossless' && audioQuality !== 'hi-res') return null;

  return (
    <span
      className={`flex shrink-0 items-center gap-[0.3em] whitespace-nowrap font-semibold ${className}`}
      // The text is sized from the height, so both logos weigh the same side by side
      style={{ fontSize: `calc(${height} * 1.05)`, height, lineHeight: 1 }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 26 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        style={{ height, width: 'auto' }}
      >
        <path d="M1.5 6.5v3M6.1 3.5v9M10.7 1.2v13.6M15.3 4.5v7M19.9 2.5v11M24.5 6.5v3" />
      </svg>
      {LABELS[audioQuality]}
    </span>
  );
}

export default memo(AudioFormatBadge);
