import type { AudioQuality } from '@seerial/domain';
import { memo } from 'react';
import DolbyAtmosBadge from './dolby-atmos-badge';

const LABELS = { lossless: 'Lossless', 'hi-res': 'Hi-Res Lossless' } as const;

interface AudioFormatBadgeProps {
  hasDolbyAtmos?: boolean;
  audioQuality?: AudioQuality | null;
  className?: string;
  /** Height of the Dolby Atmos logo, and font size of the text badges. */
  height: string;
  /** Over artwork: the text badges take a dark background instead of one tinted by the text. */
  onImage?: boolean;
}

/** The logo of the best format to announce: Dolby Atmos, Hi-Res Lossless or Lossless. */
function AudioFormatBadge({
  hasDolbyAtmos,
  audioQuality,
  className = '',
  height,
  onImage = false,
}: AudioFormatBadgeProps) {
  if (hasDolbyAtmos) return <DolbyAtmosBadge className={className} height={height} />;
  if (audioQuality !== 'lossless' && audioQuality !== 'hi-res') return null;

  return (
    // Not a span: the global `span` color would keep it white on a focused (white) card
    <div
      className={`shrink-0 whitespace-nowrap rounded-[0.35em] px-[0.5em] py-[0.3em] font-semibold ${
        onImage ? 'bg-black/60' : 'bg-current/15'
      } ${className}`}
      style={{ fontSize: height, lineHeight: 1 }}
    >
      {LABELS[audioQuality]}
    </div>
  );
}

export default memo(AudioFormatBadge);
