import { FocusContext, setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { Chapter } from '@seerial/domain';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavigationScrollView } from '@/shared/components/navigation';
import { ListTitle } from '@/shared/components/text';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import ChapterCard from './chapter-card';

interface ChapterListProps {
  chapters: Chapter[];
  position: number;
  isExpanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
  onSeekCommitted?: (position: number) => void;
}

function getActiveChapterIndex(chapters: Chapter[], position: number): number {
  let activeIndex = 0;
  for (let i = 0; i < chapters.length; i++) {
    if (chapters[i].time <= position) {
      activeIndex = i;
    }
  }
  return activeIndex;
}

function ChapterList({
  chapters,
  position,
  isExpanded,
  onExpand,
  onCollapse,
  onSeekCommitted,
}: ChapterListProps) {
  const { t } = useTranslation();
  const activeIndex = getActiveChapterIndex(chapters, position);
  const activeChapterId = `chapter-${activeIndex}`;
  // The list follows the chapter with the focus; until there is one, the one playing
  const [focusedChapterId, setFocusedChapterId] = useState<string | null>(null);

  const { ref, focusKey } = useFocusable({
    focusKey: NavigationFocusKeys.player.chapters,
    trackChildren: true,
    saveLastFocusedChild: false,
    onFocus: onExpand,
    onBlur: () => {
      setFocusedChapterId(null);
      onCollapse();
    },
    onArrowPress: (direction) => {
      if (direction === 'up') {
        onCollapse();
        setFocus(NavigationFocusKeys.player.timeline);
        return false;
      }
      return true;
    },
  });

  useEffect(() => {
    if (isExpanded) {
      setFocus(activeChapterId);
    }
  }, [isExpanded, activeChapterId]);

  const handleChapterEnter = useCallback(
    (chapterTime: number) => {
      onSeekCommitted?.(chapterTime);
      invoke('set_position', { position: chapterTime }).catch(console.error);
    },
    [onSeekCommitted],
  );

  if (!chapters.length) return null;

  return (
    <FocusContext.Provider value={focusKey}>
      <div ref={ref} className="w-full flex flex-col gap-2">
        <ListTitle>{t('chapters')}</ListTitle>
        <NavigationScrollView
          customFocusKey={`${NavigationFocusKeys.player.chapters}-scroll`}
          direction="horizontal"
          scrollMode="center"
          focusedElementId={focusedChapterId ?? activeChapterId}
          isRestoringFocus={false}
          className="gap-4 pb-2"
        >
          {chapters.map((chapter, i) => (
            <ChapterCard
              // Some files have several chapters at the same time
              key={`chapter-${i}-${chapter.time}`}
              chapter={chapter}
              isActive={i === activeIndex}
              focusKey={`chapter-${i}`}
              onEnterPress={() => handleChapterEnter(chapter.time)}
              onFocus={() => setFocusedChapterId(`chapter-${i}`)}
            />
          ))}
        </NavigationScrollView>
      </div>
    </FocusContext.Provider>
  );
}

export default ChapterList;
