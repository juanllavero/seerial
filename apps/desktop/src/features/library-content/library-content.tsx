import { getCurrentFocusKey } from '@noriginmedia/norigin-spatial-navigation';
import { API, apiClient, useReorderLibraryItems } from '@seerial/api';
import { LibraryContentItemType, type LibraryItem, LibraryTypes } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useDataStore, useGradientStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { NavigationGridView } from '@/shared/components/navigation';
import Page from '@/shared/components/page';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import ContentCard, { type ReorderingArrows } from '@/shared/components/ui/content-card';
import type { ScrollMode } from '@/shared/hooks/use-auto-scroll';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { preloadInBackground } from '@/shared/images/image-preload';
import { getImageSrc } from '@/shared/images/image-source';
import { prefetchDetails, prefetchOnFocus } from '@/shared/prefetch/prefetch';
import { useSettingsStore } from '@/shared/stores';
import { openFromCard, useCardTransition } from '@/shared/transitions/card-transition';
import { getCardSubtitle, getCardWatchIndicator } from './card-info';
import { useGridFocus } from './use-grid-focus';


interface LibraryContentState {
  contextMenuItem: LibraryItem | null;
  previousFocusKey?: string;
  isReorderingMode: boolean;
  reorderingItemId: string | null;
  localItems: LibraryItem[];
}

type LibraryContentAction =
  | { type: 'set-local-items'; items: LibraryItem[] }
  | { type: 'open-context-menu'; item: LibraryItem; previousFocusKey?: string }
  | { type: 'close-context-menu' }
  | { type: 'enter-reorder-mode'; itemId: string }
  | { type: 'exit-reorder-mode' }
  | {
      type: 'move-reorder-item';
      itemId: string;
      direction: 'up' | 'down' | 'left' | 'right';
      itemsPerRow: number;
    };

function libraryContentReducer(
  state: LibraryContentState,
  action: LibraryContentAction,
): LibraryContentState {
  switch (action.type) {
    case 'set-local-items':
      return { ...state, localItems: action.items };
    case 'open-context-menu':
      return {
        ...state,
        contextMenuItem: action.item,
        previousFocusKey: action.previousFocusKey,
      };
    case 'close-context-menu':
      return { ...state, contextMenuItem: null };
    case 'enter-reorder-mode':
      return {
        ...state,
        isReorderingMode: true,
        reorderingItemId: action.itemId,
      };
    case 'exit-reorder-mode':
      return {
        ...state,
        isReorderingMode: false,
        reorderingItemId: null,
      };
    case 'move-reorder-item': {
      const idx = state.localItems.findIndex((item) => item.id === action.itemId);
      if (idx === -1) {
        return state;
      }

      let newIdx = idx;
      if (action.direction === 'left') {
        newIdx = idx - 1;
      } else if (action.direction === 'right') {
        newIdx = idx + 1;
      } else if (action.direction === 'up') {
        newIdx = idx - action.itemsPerRow;
      } else if (action.direction === 'down') {
        newIdx = idx + action.itemsPerRow;
      }

      if (newIdx < 0 || newIdx >= state.localItems.length) {
        return state;
      }

      const next = [...state.localItems];
      [next[idx], next[newIdx]] = [next[newIdx], next[idx]];
      return { ...state, localItems: next };
    }
    default:
      return state;
  }
}

const EAGER_ROWS = 5;

function uniqueById(items: LibraryItem[]): LibraryItem[] {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function getReorderingArrows(
  isItemReordering: boolean,
  idx: number,
  finalItemsPerRow: number,
  totalItems: number,
): ReorderingArrows | undefined {
  if (!isItemReordering) {
    return undefined;
  }

  return {
    up: idx - finalItemsPerRow >= 0,
    down: idx + finalItemsPerRow < totalItems,
    left: idx > 0,
    right: idx < totalItems - 1,
  };
}

function getItemImageSource(item: LibraryItem): string {
  return item.images && item.images.length === 1 ? item.images[0] : (item.coverSrc ?? '');
}

function getItemCollageImages(item: LibraryItem): string[] | undefined {
  return item.images && item.images.length > 1 ? item.images : undefined;
}

function getItemAspectRatio(isMusicLibrary: boolean, itemType: LibraryItem['type']): '1' | '2/3' {
  return isMusicLibrary || itemType === LibraryContentItemType.ALBUM ? '1' : '2/3';
}

interface LibraryContentProps {
  content: LibraryItem[] | undefined;
  libraryId?: string;
  libraryType?: string;
  selectedElement: LibraryItem | null;
  setSelectedElement: (item: LibraryItem) => void;
  scrollMode?: ScrollMode;
  /**
   * Persists a new order of the items when they are not the content of a library (playlists).
   * Setting it also enables the reorder mode in music content.
   */
  onReorder?: (orderedItems: { id: string; type: string }[]) => Promise<unknown>;
}

/** The first rows of cards come in one after the other (a little by row and by column). */
const ENTER_ROWS = 4;
function getEnterDelay(index: number, perRow: number): number | undefined {
  if (index >= perRow * ENTER_ROWS) return undefined;
  return Math.floor(index / perRow) * 45 + (index % perRow) * 14;
}

function LibraryContent({
  content,
  libraryId,
  libraryType,
  selectedElement,
  setSelectedElement,
  scrollMode = 'start',
  onReorder,
}: LibraryContentProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  // Reordering changes the order for everybody: only administrators can persist it
  const isAdmin = useIsAdmin();
  const setGradientImageSrc = useGradientStore((state) => state.setGradientImageSrc);

  useEffect(() => {
    const src = selectedElement?.coverSrc || selectedElement?.images?.[0] || '';
    setGradientImageSrc(src);
  }, [selectedElement, setGradientImageSrc]);
  const itemsPerRow = useSettingsStore((s) => s.settings.cardsPerRow);
  const showWatchIndicator = useSettingsStore((s) => s.settings.watchedIndicator);
  const isMusicLibrary = libraryType === LibraryTypes.MUSIC;
  // Without a library or a handler to persist it (the albums of several libraries together) a new
  // order would only be shown until the next load
  const canReorder = isAdmin && (!!libraryId || !!onReorder);
  // In music the menu only has the reorder mode
  const canOpenMenu = canReorder || !isMusicLibrary;
  const finalItemsPerRow = isMusicLibrary ? itemsPerRow - 1 : itemsPerRow; // Music libraries have smaller cards, so we can fit more in the same space.
  const cardWidth = `calc((100% - ${finalItemsPerRow - 1} * var(--card-gap)) / ${finalItemsPerRow})`;
  const defaultImageSrc = isMusicLibrary ? '/img/songDefault.png' : '/img/fileNotFound.jpg';

  const setLastFocusedElementId = useDataStore((state) => state.setLastFocusedElementId);
  const [libraryState, dispatch] = useReducer(libraryContentReducer, {
    contextMenuItem: null,
    previousFocusKey: undefined,
    isReorderingMode: false,
    reorderingItemId: null,
    localItems: uniqueById(content ?? []),
  });
  const { contextMenuItem, previousFocusKey, isReorderingMode, reorderingItemId, localItems } =
    libraryState;
  const localItemsRef = useRef(localItems);
  localItemsRef.current = localItems;

  const isReorderingModeRef = useRef(isReorderingMode);
  isReorderingModeRef.current = isReorderingMode;

  useEffect(() => {
    if (!isReorderingModeRef.current && content) {
      dispatch({ type: 'set-local-items', items: uniqueById(content) });
    }
  }, [content]);

  const { mutateAsync: reorderItems } = useReorderLibraryItems(libraryId ?? '');

  const { focusedId, isRestoringFocus, rememberFocus } = useGridFocus(content);
  // The card that its poster is coming back to appears when it lands, not rising with the rest
  const [returningCardKey] = useState(() => {
    const { phase, origin } = useCardTransition.getState();
    return phase === 'returning' ? origin?.focusKey : undefined;
  });

  const handleFocus = useCallback(
    (item: LibraryItem) => {
      if (!rememberFocus(item.id)) return;
      setSelectedElement(item);
      setLastFocusedElementId(item.id);
      prefetchOnFocus(item);
    },
    [rememberFocus, setSelectedElement, setLastFocusedElementId],
  );

  const handleAction = useCallback(
    (item: LibraryItem) => {
      // The page transition takes a moment: use it
      void prefetchDetails(item);
      openFromCard(
        {
          focusKey: item.id,
          type: item.type,
          id: item.id,
          backgroundSrc: item.details?.backgroundSrc,
          colorsSrc: item.coverSrc || item.images?.[0],
          // The cover of an album or a playlist is the poster itself, and travels to it
          kind: item.type === 'album' || item.type === 'playlist' ? 'cover' : 'backdrop',
        },
        () =>
          navigate(
            `/details/${item.type}/${item.id}${item.type === 'collection' ? `/${libraryType}` : ''}`,
            {
              state: {
                cachedDetails: item.details,
                numberOfItems: item.numberOfItems,
                collectionId: item.collectionId,
                currentSeasonNumber: item.currentSeasonNumber,
                libraryType: libraryType,
                collageImages: item.images,
              },
            },
          ),
      );
    },
    [navigate, libraryType],
  );

  const handleMarkWatched = useCallback(
    async (item: LibraryItem, watched: boolean) => {
      try {
        if (item.type === 'movie') {
          await apiClient.post(API.movies.setWatchState(item.id), { watched });
        } else if (item.type === 'series') {
          await apiClient.post(API.series.setWatchState(item.id), { watched });
        } else if (item.type === 'collection') {
          const res = await apiClient.get<{
            movies: LibraryItem[];
            series: LibraryItem[];
          }>(API.collections.content(item.id));
          await Promise.all([
            ...res.data.movies.map((m) =>
              apiClient.post(API.movies.setWatchState(m.id), { watched }),
            ),
            ...res.data.series.map((s) =>
              apiClient.post(API.series.setWatchState(s.id), { watched }),
            ),
          ]);
        }
        await queryClient.invalidateQueries({ queryKey: ['libraries', 'content', libraryId] });
      } catch {
        // Silently fail
      }
    },
    [queryClient, libraryId],
  );

  const handleReorderMove = useCallback(
    async (itemId: string, direction: 'up' | 'down' | 'left' | 'right') => {
      const items = localItemsRef.current;
      const idx = items.findIndex((item) => item.id === itemId);
      if (idx === -1) return;

      let newIdx = idx;
      if (direction === 'left') newIdx = idx - 1;
      else if (direction === 'right') newIdx = idx + 1;
      else if (direction === 'up') newIdx = idx - finalItemsPerRow;
      else if (direction === 'down') newIdx = idx + finalItemsPerRow;

      if (newIdx < 0 || newIdx >= items.length) return;

      const next = [...items];

      const [movedItem] = next.splice(idx, 1);

      next.splice(newIdx, 0, movedItem);

      dispatch({ type: 'set-local-items', items: next });

      setTimeout(() => {
        const el = document.querySelector(`[data-focus-key="${itemId}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);

      const orderedItems = next.map((item) => ({ id: item.id, type: item.type }));

      try {
        if (onReorder) {
          await onReorder(orderedItems);
        } else if (libraryId) {
          await reorderItems({ orderedItems });
          queryClient.invalidateQueries({ queryKey: ['libraries', 'content', libraryId] });
        }
      } catch (error) {
        console.error('Error reordering items:', error);
      }
    },
    [finalItemsPerRow, libraryId, onReorder, reorderItems, queryClient],
  );

  const handleExitReorder = useCallback(() => {
    dispatch({ type: 'exit-reorder-mode' });
  }, []);

  const handleLongPress = useCallback((item: LibraryItem) => {
    dispatch({
      type: 'open-context-menu',
      item,
      previousFocusKey: getCurrentFocusKey() ?? item.id,
    });
  }, []);

  useKeyboardBack({
    enabled: isReorderingMode,
    navigateOnBack: false,
    capture: true,
    preAction: handleExitReorder,
  });

  // Posters of the rows around the focused one are loaded before they are scrolled into view
  const focusedIndex = Math.max(
    0,
    localItems.findIndex((item) => item.id === focusedId),
  );

  // The rest of the posters are downloaded behind, the closest to the focus first
  const focusedIndexRef = useRef(focusedIndex);
  focusedIndexRef.current = focusedIndex;
  useEffect(() => {
    const start = focusedIndexRef.current;
    const sources = [...localItems.slice(start), ...localItems.slice(0, start).reverse()].map(
      (item) =>
        getImageSrc(getItemCollageImages(item)?.[0] ?? getItemImageSource(item), {
          tmdbSize: 'w500',
        }),
    );
    return preloadInBackground(sources);
  }, [localItems]);

  const cards = useMemo(
    () =>
      localItems.map((item, idx) => {
        const isItemReordering = isReorderingMode && reorderingItemId === item.id;
        const reorderingArrows = getReorderingArrows(
          isItemReordering,
          idx,
          finalItemsPerRow,
          localItems.length,
        );

        return (
          <ContentCard
            key={item.id}
            customKey={item.id}
            eagerImage={Math.abs(idx - focusedIndex) <= finalItemsPerRow * EAGER_ROWS}
            title={item.title}
            subtitle={getCardSubtitle(item, libraryType, t)}
            {...(showWatchIndicator ? getCardWatchIndicator(item) : {})}
            audioQuality={
              item.type === 'album' || item.type === 'collection' ? item.audioQuality : undefined
            }
            hasDolbyAtmos={
              (item.type === 'album' || item.type === 'collection') && !!item.hasDolbyAtmos
            }
            width={cardWidth}
            enterDelayMs={
              item.id === returningCardKey ? undefined : getEnterDelay(idx, finalItemsPerRow)
            }
            onFocus={() => handleFocus(item)}
            aspectRatio={getItemAspectRatio(isMusicLibrary, item.type)}
            imgSrc={getItemImageSource(item)}
            collageImages={getItemCollageImages(item)}
            defaultImageSrc={defaultImageSrc}
            action={() => {
              if (isReorderingMode && reorderingItemId === item.id) {
                handleExitReorder();
              } else {
                handleAction(item);
              }
            }}
            onLongPress={isReorderingMode || !canOpenMenu ? undefined : () => handleLongPress(item)}
            isReordering={isItemReordering}
            reorderingArrows={reorderingArrows}
            onReorderMove={isItemReordering ? (dir) => handleReorderMove(item.id, dir) : undefined}
          />
        );
      }),
    [
      localItems,
      focusedIndex,
      cardWidth,
      isMusicLibrary,
      defaultImageSrc,
      handleFocus,
      handleAction,
      handleLongPress,
      canOpenMenu,
      handleExitReorder,
      handleReorderMove,
      isReorderingMode,
      reorderingItemId,
      finalItemsPerRow,
      libraryType,
      showWatchIndicator,
      returningCardKey,
      t,
    ],
  );

  return (
    <Page padding="0 4dvh">
      <NavigationGridView
        className="z-10 w-full flex-1 gap-(--card-gap) content-start pt-[2dvh] pb-[4dvh]"
        scrollMode={scrollMode}
        focusedElementId={focusedId}
        isRestoringFocus={isRestoringFocus}
      >
        {cards}
      </NavigationGridView>

      {contextMenuItem && (
        <CardContextMenu
          title={contextMenuItem.title}
          previousFocusKey={previousFocusKey}
          onClose={() => dispatch({ type: 'close-context-menu' })}
          items={[
            ...(canReorder
              ? [
                  {
                    label: t('reorderMode'),
                    action: () => {
                      dispatch({ type: 'enter-reorder-mode', itemId: contextMenuItem.id });
                    },
                  },
                ]
              : []),
            ...(isMusicLibrary
              ? []
              : [
                  {
                    label: t('markAsWatched'),
                    action: () => handleMarkWatched(contextMenuItem, true),
                  },
                ]),
          ]}
        />
      )}
    </Page>
  );
}

export default memo(LibraryContent);
