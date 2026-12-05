import { useGetLibraryContent } from '@seerial/api';
import type { Library, LibraryItem } from '@seerial/domain';
import { useCallback } from 'react';
import { MediaCard } from '@/features/library';
import { useCardWidth } from '@/shared/hooks/use-card-width';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import HorizontalList from '@/shared/lists/horizontal-list';
import { Skeleton } from '@/shared/ui/skeleton';

/** A row is a preview: the whole content is in the library page */
const MAX_ITEMS = 30;

function LibraryRow({ library }: { library: Library }) {
  const isMobile = useIsMobile();
  const { cardWidth } = useCardWidth();
  const { data: content, isLoading } = useGetLibraryContent<LibraryItem[]>(library.id, {
    params: { type: library.type },
  });
  const width = isMobile ? 140 : cardWidth * 1.2;

  const renderItem = useCallback(
    (item: LibraryItem) => (
      <div key={item.id} style={{ width }}>
        <MediaCard item={item} libraryType={library.type} libraryId={library.id} />
      </div>
    ),
    [library.id, library.type, width],
  );

  if (!isLoading && !content?.length) return null;

  return (
    <HorizontalList title={library.name}>
      {content
        ? content.slice(0, MAX_ITEMS).map(renderItem)
        : [1, 2, 3, 4, 5].map((id) => <Skeleton key={id} style={{ width, height: width * 1.5 }} />)}
    </HorizontalList>
  );
}

export default LibraryRow;
