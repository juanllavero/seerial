import type { MediaFormatBadge } from '@seerial/domain';
import { Fragment, memo } from 'react';
import { useTranslation } from 'react-i18next';

interface MediaFormatBadgesProps {
  badges: MediaFormatBadge[];
  className?: string;
}

/** Text of each format. The parts of a combined one are separated by a centered dot. */
const LABELS: Record<MediaFormatBadge, string[]> = {
  hd: ['HD'],
  '4k': ['4K'],
  'dolby-vision': ['DOLBY VISION'],
  'dolby-vision-atmos': ['DOLBY VISION', 'ATMOS'],
  hdr: ['HDR10'],
  hdr10plus: ['HDR10+'],
  'dolby-atmos': ['DOLBY ATMOS'],
  dtsx: ['DTS:X'],
  'dts-hd': ['DTS-HD MA'],
  dts: ['DTS'],
  'dolby-digital': ['DOLBY DIGITAL'],
  'dolby-digital-plus': ['DOLBY DIGITAL PLUS'],
};

/**
 * Formats of a movie shown next to its info: resolution (HD, 4K), picture (Dolby Vision, HDR10+,
 * HDR10) and audio (Dolby Atmos, DTS:X, DTS-HD MA, DTS, Dolby Digital Plus, Dolby Digital).
 * Which ones appear depends on the selected tracks, see `getMediaFormatBadges`.
 */
function MediaFormatBadges({ badges, className = '' }: MediaFormatBadgesProps) {
  const { t } = useTranslation();

  if (badges.length === 0) {
    return null;
  }

  return (
    <ul
      className={`flex flex-row items-center gap-[1dvh] list-none p-0 m-0 ${className}`}
      aria-label={t('mediaFormats')}
      data-testid="media-format-badges"
    >
      {badges.map((badge) => (
        <li
          key={badge}
          data-badge={badge}
          className="flex h-[2.7dvh] items-center gap-[0.6dvh] whitespace-nowrap rounded-[0.5dvh] border border-stone-300/60 px-[0.9dvh] text-[1.5dvh] font-semibold leading-none tracking-wider text-stone-300"
        >
          {LABELS[badge].map((part, index) => (
            <Fragment key={part}>
              {/* Drawn: the "·" character sits below the middle of capital letters */}
              {index > 0 && (
                <span aria-hidden="true" className="size-[0.4dvh] rounded-full bg-current" />
              )}
              <span>{part}</span>
            </Fragment>
          ))}
        </li>
      ))}
    </ul>
  );
}

export default memo(MediaFormatBadges);
