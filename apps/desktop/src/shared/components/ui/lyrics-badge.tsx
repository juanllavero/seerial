import type { LyricsTiming } from '@seerial/domain';
import { AlignLeft, type LucideIcon, MicVocal, Rows3 } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';

/** The more there is in the lyrics, the more the badge stands out */
const BADGES: Record<LyricsTiming, { label: string; Icon: LucideIcon; tone: string }> = {
  None: {
    label: 'lyricsBadgeText',
    Icon: AlignLeft,
    tone: 'border border-dashed border-current/40 opacity-60',
  },
  Line: { label: 'lyricsBadgeLine', Icon: Rows3, tone: 'border border-current/40 opacity-80' },
  Word: {
    label: 'lyricsBadgeWord',
    Icon: MicVocal,
    tone: 'border border-transparent bg-current/15',
  },
};

interface LyricsBadgeProps {
  /** How the lyrics are synced; nothing is drawn without lyrics */
  timing?: LyricsTiming | null;
  /** Font size of the badge */
  height: string;
}

/** What kind of lyrics a song has: only text, synced by line, or by word or syllable. */
function LyricsBadge({ timing, height }: LyricsBadgeProps) {
  const { t } = useTranslation();
  if (!timing) return null;
  const { label, Icon, tone } = BADGES[timing];

  return (
    // Not a span: the global `span` color would keep it white on a focused (white) card
    <div
      title={t(`${label}Detail`)}
      className={`flex shrink-0 items-center gap-[0.35em] whitespace-nowrap rounded-[0.35em] px-[0.5em] py-[0.25em] font-semibold ${tone}`}
      style={{ fontSize: height, lineHeight: 1 }}
    >
      <Icon size="1.1em" strokeWidth={2.4} />
      {t(label)}
    </div>
  );
}

export default memo(LyricsBadge);
