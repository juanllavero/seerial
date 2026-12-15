import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { Chapter } from '@seerial/domain';
import { Romanized } from '@/shared/components/text';
import CardOutline from '@/shared/components/ui/card-outline';
import Image from '@/shared/components/ui/image';
import { useSettingsStore } from '@/shared/stores';

interface ChapterCardProps {
  chapter: Chapter;
  isActive: boolean;
  focusKey: string;
  onEnterPress: () => void;
  onFocus: () => void;
}

function ChapterCard({ chapter, isActive, focusKey, onEnterPress, onFocus }: ChapterCardProps) {
  const { cardRoundness } = useSettingsStore((state) => ({
    cardRoundness: state.settings.cardRoundness,
  }));

  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress,
    onFocus,
  });

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the keyboard uses spatial navigation
    // biome-ignore lint/a11y/useKeyWithClickEvents: Enter is handled by spatial navigation
    <div
      ref={ref}
      data-focus-key={focusKey}
      onClick={onEnterPress}
      className={`shrink-0 cursor-pointer flex flex-col overflow-hidden transition-all duration-300 ${isActive ? 'opacity-100' : 'opacity-80'} ${focused ? 'opacity-100' : ''}`}
      style={{ width: '22vh' }}
    >
      <div
        className={`relative w-full overflow-hidden ${cardRoundness} transition-all duration-300 ${focused ? 'scale-100' : 'scale-95'}`}
        style={{ aspectRatio: '16/9' }}
      >
        <Image
          url={chapter.thumbnailSrc || undefined}
          width="100%"
          height="100%"
          className="h-full w-full rounded-[inherit]"
          aspectRatio="16/9"
        />
        <CardOutline focused={focused} />
      </div>
      <div className="flex scale-95 flex-col pt-1 overflow-hidden min-h-0">
        <span className="truncate text-[1.5vh] leading-tight text-white">
          <Romanized text={chapter.title} />
        </span>
        <span
          className="truncate text-[1.25vh] leading-tight"
          style={{ color: 'var(--color-muted-foreground)' }}
        >
          {chapter.displayTime}
        </span>
      </div>
    </div>
  );
}

export default ChapterCard;
