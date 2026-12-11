import type { LibrarySearchItem, LibrarySearchItemType } from '@seerial/domain';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { NavigationScrollView } from '@/shared/components/navigation';
import ContentCard from '@/shared/components/ui/content-card';
import { getResultFocusKey, RESULT_GROUP_LABEL_KEYS } from '../constants';

export interface SearchResultGroup {
  type: LibrarySearchItemType;
  items: LibrarySearchItem[];
}

interface SearchResultsProps {
  query: string;
  groups: SearchResultGroup[];
  isSearching: boolean;
  isError: boolean;
  focusedResultKey?: string;
  onResultFocus: (focusKey: string) => void;
  onResultPress: (item: LibrarySearchItem) => void;
  /** Left from the first card of a row goes back to the keyboard. */
  onLeaveResults: () => void;
}

const SQUARE_TYPES = new Set<LibrarySearchItemType>(['album', 'artist', 'song']);

function SearchResults({
  query,
  groups,
  isSearching,
  isError,
  focusedResultKey,
  onResultFocus,
  onResultPress,
  onLeaveResults,
}: SearchResultsProps) {
  const { t } = useTranslation();
  const trimmedQuery = query.trim();

  const renderStatus = () => {
    if (isError) return t('searchError');
    if (!trimmedQuery) return t('searchHint');
    if (!groups.length && !isSearching) return t('searchNoResults', { query: trimmedQuery });
    return null;
  };

  const status = renderStatus();

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col gap-[1.2dvh]">
      <div className="flex h-[7dvh] shrink-0 items-center gap-[2dvh]">
        <div className="font-semibold text-[3vh] text-white">{t('searchResults')}</div>
        {isSearching && (
          <div className="animate-pulse text-[2dvh] text-white/60">{t('searchSearching')}</div>
        )}
      </div>

      {status && <div className="max-w-[45dvw] text-[2.2dvh] text-white/65">{status}</div>}

      <NavigationScrollView
        direction="vertical"
        customFocusKey="search-results"
        className="h-full min-h-0 gap-[2.4dvh] pb-[6dvh]"
        scrollMode="center"
        focusedElementId={focusedResultKey}
        isRestoringFocus={false}
      >
        {groups.map(({ type, items }) => (
          <div key={type} className="flex flex-col gap-[0.8dvh]">
            <div className="font-semibold text-[2.2dvh] text-white/85">
              {t(RESULT_GROUP_LABEL_KEYS[type])}
            </div>
            <NavigationScrollView
              direction="horizontal"
              className="gap-[calc(1.6dvh*var(--card-gap-scale))] px-[1dvh]! py-[1dvh]"
              scrollMode="center"
              focusedElementId={focusedResultKey}
              isRestoringFocus={false}
            >
              {items.map((item, index) => {
                const focusKey = getResultFocusKey(item);

                return (
                  <ContentCard
                    key={focusKey}
                    customKey={focusKey}
                    imgSrc={item.imageSrc ?? ''}
                    title={item.title}
                    subtitle={item.subtitle}
                    width={SQUARE_TYPES.has(item.type) ? '15dvw' : '11dvw'}
                    aspectRatio={SQUARE_TYPES.has(item.type) ? '1' : '2/3'}
                    action={() => onResultPress(item)}
                    onFocus={() => onResultFocus(focusKey)}
                    onArrowPress={(direction) => {
                      if (direction === 'left' && index === 0) {
                        onLeaveResults();
                        return false;
                      }

                      return true;
                    }}
                  />
                );
              })}
            </NavigationScrollView>
          </div>
        ))}
      </NavigationScrollView>
    </div>
  );
}

export default memo(SearchResults);
