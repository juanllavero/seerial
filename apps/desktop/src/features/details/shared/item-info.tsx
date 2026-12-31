import type { AudioQuality } from '@seerial/domain';
import { Fragment } from 'react';
import MarqueeText from '@/shared/components/text/marquee-text';
import AudioFormatBadge from '@/shared/components/ui/audio-format-badge';

interface ItemInfoProps {
  title: string;
  /** Short facts, separated by dots. The empty ones are left out. */
  facts: React.ReactNode[];
  hasDolbyAtmos?: boolean;
  audioQuality?: AudioQuality | null;
  /** A quiet note at the end, e.g. "Watched". */
  note?: string;
  description?: string;
}

/** What is under the lists of a collection: about the card that has the focus. */
function ItemInfo({ title, facts, hasDolbyAtmos, audioQuality, note, description }: ItemInfoProps) {
  const shown = facts.filter(Boolean);
  const hasBadge = hasDolbyAtmos || audioQuality === 'lossless' || audioQuality === 'hi-res';

  return (
    // Divs: a global rule colours every span
    <div className="flex flex-col gap-[1dvh] pr-[6vw] pl-16">
      {/* Each title starts its own scroll from the beginning */}
      <MarqueeText key={title} text={title} className="font-bold text-[2.8dvh] text-stone-100" />
      <div className="flex min-w-0 items-center gap-[1.6dvh] whitespace-nowrap text-[2dvh] text-stone-200">
        {shown.map((fact, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a few texts with no state
          <Fragment key={index}>
            {index > 0 && <div className="text-stone-500">·</div>}
            <div>{fact}</div>
          </Fragment>
        ))}
        {hasBadge && (
          <AudioFormatBadge
            hasDolbyAtmos={hasDolbyAtmos}
            audioQuality={audioQuality}
            height="1.5dvh"
          />
        )}
        {!!note && <div className="text-stone-500">{note}</div>}
      </div>
      {!!description && (
        <div className="line-clamp-2 max-w-[60vw] text-[1.9dvh] text-stone-400">{description}</div>
      )}
    </div>
  );
}

export default ItemInfo;
