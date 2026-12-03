import type { LibraryItem, LibraryType } from '@seerial/domain';
import { useReorderableList } from '@seerial/hooks';
import { useDataStore } from '@seerial/stores';
import type { QueryObserverResult } from '@tanstack/react-query';
import { useEffect } from 'react';
import { shallow } from 'zustand/vanilla/shallow';
import { useCardWidth } from '@/shared/hooks/use-card-width';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { SortableGrid } from '@/shared/lists/sortable-grid';
import Grid from '@/shared/ui/grid';
import MediaCard from './cards/media-card';

interface LibraryContentProps {
  libraryContent: LibraryItem[];
  libraryType: LibraryType;
  libraryId: string;
  mutate: () => Promise<QueryObserverResult<LibraryItem[], Error>>;
}

function LibraryContent({ libraryContent, libraryType, libraryId, mutate }: LibraryContentProps) {
  const { setCurrentBackground } = useDataStore(
    (state) => ({
      setCurrentBackground: state.setCurrentBackground,
    }),
    shallow,
  );
  const isMobile = useIsMobile();
  const { cardWidth } = useCardWidth();

  const { items, handleDragEnd } = useReorderableList(libraryContent, libraryId, mutate);

  // biome-ignore lint/correctness/useExhaustiveDependencies: <Need to be on start>
  useEffect(() => {
    setCurrentBackground(undefined);
  }, []);

  return (
    <Grid
      columns={
        isMobile
          ? `repeat(auto-fit, minmax(${cardWidth * 0.8}px, 1fr))`
          : `repeat(auto-fit, minmax(${cardWidth * 0.8}px, ${cardWidth * 1.2}px))`
      }
      rows="0fr"
      gap="1rem"
      height="100%"
      padding={isMobile ? '1rem 1rem 5rem 1rem' : '2rem 2rem 5rem 2rem'}
      scroll="vertical"
      justifyContent="start"
      alignItems="start"
      hideScrollbar
    >
      <SortableGrid
        items={items}
        onDragEnd={handleDragEnd}
        renderItem={(item: LibraryItem) => (
          <MediaCard key={item.id} item={item} libraryType={libraryType} libraryId={libraryId} />
        )}
      />
    </Grid>
  );
}

export default LibraryContent;
