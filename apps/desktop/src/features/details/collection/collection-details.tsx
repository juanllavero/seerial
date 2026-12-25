import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useGetCollectionContent, useReorderCollectionContent } from '@seerial/api';
import {
  type Collection,
  type DetailsData,
  type LibraryItem,
  type LibraryType,
  LibraryTypes,
  splitLiveAlbums,
} from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useDataStore, useGradientStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import { DetailsWithRelatedContent, useRelatedContent } from '@/features/details/shared';
import { useCollectionAlbumsMetadata } from '@/features/details/shared/use-online-metadata';
import GradientBackground from '@/shared/components/backgrounds/gradient-background';
import PageBackground from '@/shared/components/backgrounds/page-background';
import { NavigationScrollView } from '@/shared/components/navigation';
import Page from '@/shared/components/page';
import { ListTitle, Subtitle } from '@/shared/components/text';
import Secondary from '@/shared/components/text/secondary';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import ContentCard, { type ReorderingArrows } from '@/shared/components/ui/content-card';
import FlexBox from '@/shared/components/ui/flex-box';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import {
  openFromCard,
  reportPageBackdrop,
  useCardEntering,
  useRiseBase,
} from '@/shared/transitions/card-transition';

type CollectionSectionKey = 'albums' | 'liveAlbums' | 'movies' | 'shows';

interface CollectionSection {
  key: CollectionSectionKey;
  title: string;
  items: LibraryItem[];
  itemType: 'album' | 'movie' | 'series';
  aspectRatio: string;
}

interface CollectionContentData {
  movies: LibraryItem[];
  series: LibraryItem[];
  albums: LibraryItem[];
}

function isSingleAlbum(album: LibraryItem): boolean {
  const title = typeof album.title === 'string' ? album.title.toLowerCase() : '';
  const isSingleTitle = title.includes('single') || title.includes('sigle');
  const isShort = album.numberOfItems < 4;
  return isSingleTitle || isShort;
}

function splitCollectionAlbums(
  libraryType: LibraryType | undefined,
  content: CollectionContentData | undefined,
): { singles: LibraryItem[]; normalAlbums: LibraryItem[]; liveAlbums: LibraryItem[] } {
  const { albums, liveAlbums } = splitLiveAlbums(content?.albums ?? []);
  // Only music libraries tell singles apart
  if (libraryType !== LibraryTypes.MUSIC) {
    return { singles: [], normalAlbums: albums, liveAlbums };
  }

  return {
    singles: albums.filter((album) => isSingleAlbum(album)),
    normalAlbums: albums.filter((album) => !isSingleAlbum(album)),
    liveAlbums,
  };
}

/** What the collection holds, e.g. "2 series" or "3 movies · 1 series". */
function buildContentSummary(
  t: (key: string, options?: Record<string, unknown>) => string,
  content: CollectionContentData | undefined,
): string {
  const counts: [string, number][] = [
    ['movieCount', content?.movies?.length ?? 0],
    ['showCount', content?.series?.length ?? 0],
    ['albumCount', content?.albums?.length ?? 0],
  ];
  return counts
    .filter(([, count]) => count > 0)
    .map(([key, count]) => t(key, { count }))
    .join(' · ');
}

/** The years of the collection, when it has real ones (the server sends "-" or nothing otherwise). */
function getCollectionYears(year: string | undefined): string | undefined {
  const text = year?.trim();
  return text && text !== '-' && text !== 'N/A' ? text : undefined;
}

function buildSectionsByKey(
  t: (key: string) => string,
  collectionContent: CollectionContentData | undefined,
  normalAlbums: LibraryItem[],
  liveAlbums: LibraryItem[],
): Record<CollectionSectionKey, CollectionSection> {
  return {
    shows: {
      key: 'shows',
      title: t('shows'),
      items: collectionContent?.series ?? [],
      itemType: 'series',
      aspectRatio: '2/3',
    },
    movies: {
      key: 'movies',
      title: t('movies'),
      items: collectionContent?.movies ?? [],
      itemType: 'movie',
      aspectRatio: '2/3',
    },
    albums: {
      key: 'albums',
      title: t('albums'),
      items: normalAlbums,
      itemType: 'album',
      aspectRatio: '1',
    },
    liveAlbums: {
      key: 'liveAlbums',
      title: t('liveAlbums'),
      items: liveAlbums,
      itemType: 'album',
      aspectRatio: '1',
    },
  };
}

function buildOrderedSections(
  libraryType: LibraryType | undefined,
  sectionsByKey: Record<CollectionSectionKey, CollectionSection>,
  singles: LibraryItem[],
  t: (key: string) => string,
): CollectionSection[] {
  const orderedSections = getOrderedSectionKeys(libraryType).reduce<CollectionSection[]>(
    (acc, key) => {
      const section = sectionsByKey[key];
      if (section.items.length > 0) {
        acc.push(section);
      }
      return acc;
    },
    [],
  );

  if (libraryType !== LibraryTypes.MUSIC || singles.length === 0) {
    return orderedSections;
  }

  return [
    {
      key: 'albums',
      title: t('singles'),
      items: singles,
      itemType: 'album',
      aspectRatio: '1',
    },
    ...orderedSections,
  ];
}

function getFirstFocusedElementId(sections: CollectionSection[]): string | undefined {
  const firstSection = sections[0];
  const firstItem = firstSection?.items[0];

  if (firstSection && firstItem) {
    return `${firstSection.key}-${firstItem.id}`;
  }

  return undefined;
}

function getOrderedSectionKeys(libraryType: LibraryType | undefined): CollectionSectionKey[] {
  switch (libraryType) {
    case 'Movies':
      return ['movies'];
    case 'Music':
      return ['albums', 'liveAlbums'];
    case 'Shows':
      return ['shows'];
    default:
      return ['shows', 'movies', 'albums', 'liveAlbums'];
  }
}

function buildContentCardArrowHandler(
  isFirstSection: boolean,
  isLastSection: boolean,
  hasRelatedContent: boolean,
  navigateToRelated: () => void,
): ((direction: string) => boolean) | undefined {
  if (!isFirstSection && !(isLastSection && hasRelatedContent)) {
    return undefined;
  }
  return (direction: string) => {
    // This page has no top bar and nothing above the first row: the focus stays where it is
    if (isFirstSection && direction === 'up') return false;
    // Nothing is below the last row: going down from it opens the related content
    if (isLastSection && hasRelatedContent && direction === 'down') {
      navigateToRelated();
      return false;
    }
    return true;
  };
}

type ContentKey = keyof CollectionContentData;

const CONTENT_KEY_BY_TYPE: Record<string, ContentKey> = {
  movie: 'movies',
  series: 'series',
  album: 'albums',
};

function applyOrderOverride(
  content: CollectionContentData,
  override: Partial<Record<ContentKey, string[]>>,
): CollectionContentData {
  const sortBy = (items: LibraryItem[], ids: string[] | undefined) => {
    if (!ids) return items;
    const position = new Map(ids.map((id, index) => [id, index]));
    return [...items].sort(
      (a, b) => (position.get(a.id) ?? ids.length) - (position.get(b.id) ?? ids.length),
    );
  };
  return {
    movies: sortBy(content.movies, override.movies),
    series: sortBy(content.series, override.series),
    albums: sortBy(content.albums, override.albums),
  };
}

/**
 * Centers a card in its own horizontal list. `scrollIntoView` is not used because it also scrolls
 * the ancestors, which would slide the page to the related content.
 */
function centerInHorizontalList(focusKey: string) {
  const card = document.querySelector<HTMLElement>(`[data-focus-key="${focusKey}"]`);
  const list = card?.closest<HTMLElement>('.overflow-x-auto');
  if (!card || !list) return;

  const cardRect = card.getBoundingClientRect();
  const listRect = list.getBoundingClientRect();
  const cardLeft = cardRect.left - listRect.left + list.scrollLeft;
  const target = cardLeft - (list.clientWidth - card.offsetWidth) / 2;
  const maxScroll = list.scrollWidth - list.clientWidth;
  list.scrollTo({ left: Math.min(Math.max(0, target), maxScroll), behavior: 'smooth' });
}

function getReorderingArrows(items: LibraryItem[], itemId: string): ReorderingArrows {
  const index = items.findIndex((item) => item.id === itemId);
  return { up: false, down: false, left: index > 0, right: index < items.length - 1 };
}

interface CollectionDetailsProps {
  collectionId: string;
  collection: Collection | undefined;
  isLoading: boolean;
  details: DetailsData | undefined;
  libraryType: LibraryType | undefined;
  /** Up to 4 cover paths for collage rendering, forwarded from the library grid. */
  collageImages?: string[];
}

function CollectionDetails({
  collectionId,
  collection,
  isLoading,
  details,
  libraryType,
  collageImages,
}: CollectionDetailsProps) {
  return (
    <DetailsWithRelatedContent
      collectionId={collectionId}
      libraryType={libraryType}
      backgroundSrc={details?.backgroundSrc ?? collection?.backgroundSrc}
      background={
        <>
          {/* The colors of the poster: the page has them from the first frame, and they are what is
              seen when there is no background image (the poster is not used as one) */}
          <GradientBackground
            imageSrc={
              details?.coverSrc ||
              collection?.coverSrc ||
              collection?.backgroundSrc ||
              collageImages?.[0] ||
              ''
            }
            index={0}
          />
          <PageBackground imageSrc={details?.backgroundSrc ?? collection?.backgroundSrc} />
        </>
      }
    >
      <CollectionDetailsContent
        collectionId={collectionId}
        collection={collection}
        isLoading={isLoading}
        details={details}
        libraryType={libraryType}
        collageImages={collageImages}
      />
    </DetailsWithRelatedContent>
  );
}

function CollectionDetailsContent({
  collectionId,
  collection,
  isLoading,
  details,
  libraryType,
  collageImages,
}: CollectionDetailsProps) {
  const { navigateToRelated, hasRelatedContent, isRelatedVisible } = useRelatedContent();
  const isEntering = useCardEntering();
  const riseBaseMs = useRiseBase();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setGradientImageSrc = useGradientStore((state) => state.setGradientImageSrc);
  const { lastFocusedElementId, setLastFocusedElementId } = useDataStore(
    (s) => ({
      lastFocusedElementId: s.lastFocusedElementId,
      setLastFocusedElementId: s.setLastFocusedElementId,
    }),
    shallow,
  );
  useKeyboardBack();

  // Going back to its card the page leaves with the background that it has
  const backgroundSrc = details?.backgroundSrc ?? collection?.backgroundSrc;
  useEffect(() => {
    if (!isLoading) reportPageBackdrop(`collection:${collectionId}`, backgroundSrc);
  }, [collectionId, backgroundSrc, isLoading]);

  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();
  const { mutateAsync: reorderContent } = useReorderCollectionContent(collectionId);
  const { data: fetchedContent } = useGetCollectionContent<CollectionContentData>(collectionId, {
    enabled: !!collectionId,
  });
  useCollectionAlbumsMetadata(collectionId, !!fetchedContent?.albums?.length);
  // Order chosen by the user, shown at once while the server saves it
  const [orderOverride, setOrderOverride] = useState<Partial<Record<ContentKey, string[]>>>({});
  const [reordering, setReordering] = useState<{ itemId: string } | null>(null);
  const [menuItem, setMenuItem] = useState<{ item: LibraryItem; previousFocusKey: string } | null>(
    null,
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the collection changes
  useEffect(() => {
    setOrderOverride({});
    setReordering(null);
  }, [collectionId]);

  const collectionContent = useMemo(
    () => (fetchedContent ? applyOrderOverride(fetchedContent, orderOverride) : fetchedContent),
    [fetchedContent, orderOverride],
  );

  const { singles, normalAlbums, liveAlbums } = useMemo(
    () => splitCollectionAlbums(libraryType, collectionContent),
    [libraryType, collectionContent],
  );

  const sectionsByKey = useMemo(
    () => buildSectionsByKey(t, collectionContent, normalAlbums, liveAlbums),
    [t, collectionContent, normalAlbums, liveAlbums],
  );

  const orderedSections = useMemo(
    () => buildOrderedSections(libraryType, sectionsByKey, singles, t),
    [libraryType, sectionsByKey, singles, t],
  );

  // The cards are memoized and keep the handler of their last render: read the latest state
  // from refs so that consecutive moves always start from the order already shown
  const collectionContentRef = useRef(collectionContent);
  collectionContentRef.current = collectionContent;
  const orderedSectionsRef = useRef(orderedSections);
  orderedSectionsRef.current = orderedSections;

  const handleReorderMove = useCallback(
    async (itemId: string, direction: 'left' | 'right') => {
      const content = collectionContentRef.current;
      const section = orderedSectionsRef.current.find((candidate) =>
        candidate.items.some((item) => item.id === itemId),
      );
      if (!content || !section) return;

      const contentKey = CONTENT_KEY_BY_TYPE[section.itemType];
      const full = content[contentKey];
      const sectionIds = new Set(section.items.map((item) => item.id));
      const sectionIndex = section.items.findIndex((item) => item.id === itemId);
      const targetIndex = direction === 'left' ? sectionIndex - 1 : sectionIndex + 1;
      if (targetIndex < 0 || targetIndex >= section.items.length) return;

      // The section may be a part of the albums (singles): swap inside it, keep the rest in place
      const reorderedSection = [...section.items];
      [reorderedSection[sectionIndex], reorderedSection[targetIndex]] = [
        reorderedSection[targetIndex],
        reorderedSection[sectionIndex],
      ];
      let next = 0;
      const nextFull = full.map((item) =>
        sectionIds.has(item.id) ? reorderedSection[next++] : item,
      );

      // Updated now, not at the next render, so a quick second move sees it
      const nextContent = { ...content, [contentKey]: nextFull };
      collectionContentRef.current = nextContent;
      orderedSectionsRef.current = orderedSectionsRef.current.map((candidate) =>
        candidate === section ? { ...candidate, items: reorderedSection } : candidate,
      );
      setOrderOverride((current) => ({
        ...current,
        [contentKey]: nextFull.map((item) => item.id),
      }));

      // Keep the moved card in view once it has its new place in the list
      const focusKey = `${section.key}-${itemId}`;
      setTimeout(() => centerInHorizontalList(focusKey), 50);

      try {
        await reorderContent({
          orderedItems: nextFull.map((item) => ({ id: item.id, type: item.type })),
        });
      } catch (error) {
        console.error('Error reordering collection items:', error);
      }
    },
    [reorderContent],
  );

  // The saved order is fetched again once the reorder mode ends, not after every move
  const wasReorderingRef = useRef(false);
  useEffect(() => {
    if (reordering) {
      wasReorderingRef.current = true;
    } else if (wasReorderingRef.current) {
      wasReorderingRef.current = false;
      void queryClient.invalidateQueries({ queryKey: ['collections'] });
    }
  }, [reordering, queryClient]);

  useKeyboardBack({
    enabled: !!reordering,
    navigateOnBack: false,
    capture: true,
    preAction: () => setReordering(null),
  });

  const firstFocusedElementId = useMemo(
    () => getFirstFocusedElementId(orderedSections),
    [orderedSections],
  );

  const allPageItemIds = useMemo(() => {
    const ids = new Set<string>();
    for (const section of orderedSections) {
      for (const item of section.items) {
        ids.add(`${section.key}-${item.id}`);
      }
    }
    return ids;
  }, [orderedSections]);

  const isRestoringFocus = !!lastFocusedElementId && allPageItemIds.has(lastFocusedElementId);

  const hasFocusedRef = useRef(false);
  const lastFocusTargetKeyRef = useRef<string | null>(null);

  const isScrollRestoring = isRestoringFocus && !hasFocusedRef.current;

  useEffect(() => {
    // Behind the related page (back from playing an extra): the focus is not for this page yet
    if (!firstFocusedElementId || isRelatedVisible) {
      return;
    }

    const idToFocus =
      isRestoringFocus && lastFocusedElementId ? lastFocusedElementId : firstFocusedElementId;
    const focusTargetKey = `${collectionId ?? ''}:${idToFocus}`;

    if (lastFocusTargetKeyRef.current !== focusTargetKey) {
      lastFocusTargetKeyRef.current = focusTargetKey;
      hasFocusedRef.current = false;
    }

    if (hasFocusedRef.current) {
      return;
    }

    setLastFocusedElementId(idToFocus);

    let focusRetryTimer: number | null = null;
    let focusAttempts = 0;
    const maxFocusAttempts = 12;

    const focusWhenReady = () => {
      const focusableTarget = document.querySelector(`[data-focus-key="${idToFocus}"]`);
      if (focusableTarget) {
        hasFocusedRef.current = true;
        setFocus(idToFocus);
        return;
      }

      focusAttempts += 1;
      if (focusAttempts < maxFocusAttempts) {
        focusRetryTimer = window.setTimeout(focusWhenReady, 40);
      }
    };

    const focusFrame = window.requestAnimationFrame(focusWhenReady);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      if (focusRetryTimer !== null) {
        window.clearTimeout(focusRetryTimer);
      }
    };
  }, [
    collectionId,
    firstFocusedElementId,
    isRestoringFocus,
    lastFocusedElementId,
    setLastFocusedElementId,
    isRelatedVisible,
  ]);

  useEffect(() => {
    const src =
      details?.coverSrc ||
      collection?.coverSrc ||
      collection?.backgroundSrc ||
      collageImages?.[0] ||
      '';
    setGradientImageSrc(src);
    return () => setGradientImageSrc('');
  }, [
    details?.coverSrc,
    collection?.coverSrc,
    collection?.backgroundSrc,
    collageImages,
    setGradientImageSrc,
  ]);

  if (!isLoading && !collection) return <span>Collection not found</span>;

  return (
    <Page direction="column" align="start" justify="space-between" padding="0" gap={0} fullScreen>
      <FlexBox
        direction="column"
        align="start"
        justify="start"
        padding="6dvh 4dvw 0"
        gap={0.4}
        width={'100%'}
        className="z-50 shrink-0"
      >
        <Subtitle
          className="line-clamp-2 max-w-[70dvw] leading-[1.2] text-left"
          style={{ fontSize: '9dvh' }}
        >
          {details?.title ?? collection?.title ?? ''}
        </Subtitle>
        <Secondary>
          {[getCollectionYears(details?.year), buildContentSummary(t, collectionContent)]
            .filter(Boolean)
            .join(' · ')}
        </Secondary>
      </FlexBox>

      <NavigationScrollView
        direction="vertical"
        // The top fades out, so the lists do not look cut by the title when they scroll under it
        className="w-full min-h-0 gap-6 px-[4dvw] pb-[5dvh] pt-[4dvh] z-50 [mask-image:linear-gradient(to_bottom,transparent,black_4dvh)]"
        scrollMode="center"
        focusedElementId={lastFocusedElementId}
        isRestoringFocus={isScrollRestoring}
      >
        {orderedSections.map((section, sectionIndex) => (
          <FlexBox
            // Not its `key`: the singles share the one of the albums
            key={section.title}
            direction="column"
            gap={1.5}
            width="100%"
            css={{ minWidth: 0 }}
            // The sections rise one after the other when the page was opened from a card
            className={isEntering ? 'rise' : undefined}
            style={
              isEntering
                ? { ['--rise-delay' as string]: `${riseBaseMs + sectionIndex * 80}ms` }
                : undefined
            }
          >
            <ListTitle>{section.title}</ListTitle>

            <NavigationScrollView
              direction="horizontal"
              className="z-10 w-full min-w-0 gap-(--card-gap)"
              scrollMode="center"
              focusedElementId={lastFocusedElementId}
              isRestoringFocus={isScrollRestoring}
            >
              {section.items.map((item) => {
                const isFirstSection = sectionIndex === 0;
                const isLastSection = sectionIndex === orderedSections.length - 1;
                return (
                  <ContentCard
                    key={item.id}
                    customKey={`${section.key}-${item.id}`}
                    title={item.title}
                    subtitle={item.years}
                    hasDolbyAtmos={section.itemType === 'album' && !!item.hasDolbyAtmos}
                    audioQuality={section.itemType === 'album' ? item.audioQuality : undefined}
                    imgSrc={
                      item.images && item.images.length === 1
                        ? item.images[0]
                        : (item.coverSrc ?? '')
                    }
                    collageImages={item.images && item.images.length > 1 ? item.images : undefined}
                    defaultImageSrc={
                      section.itemType === 'album'
                        ? '/img/songDefault.png'
                        : '/img/fileNotFound.jpg'
                    }
                    width={'25vh'}
                    aspectRatio={section.aspectRatio}
                    onFocus={() => {
                      setLastFocusedElementId(`${section.key}-${item.id}`);
                    }}
                    onArrowPress={buildContentCardArrowHandler(
                      isFirstSection,
                      isLastSection,
                      hasRelatedContent,
                      navigateToRelated,
                    )}
                    onLongPress={
                      isAdmin && !reordering
                        ? () =>
                            setMenuItem({
                              item,
                              previousFocusKey: `${section.key}-${item.id}`,
                            })
                        : undefined
                    }
                    isReordering={reordering?.itemId === item.id}
                    reorderingArrows={
                      reordering?.itemId === item.id
                        ? getReorderingArrows(section.items, item.id)
                        : undefined
                    }
                    onReorderMove={
                      reordering?.itemId === item.id
                        ? (direction) => {
                            if (direction === 'left' || direction === 'right') {
                              void handleReorderMove(item.id, direction);
                            }
                          }
                        : undefined
                    }
                    action={() => {
                      if (reordering) {
                        if (reordering.itemId === item.id) setReordering(null);
                        return;
                      }
                      openFromCard(
                        {
                          focusKey: `${section.key}-${item.id}`,
                          type: section.itemType,
                          id: item.id,
                          backgroundSrc: item.details?.backgroundSrc,
                          colorsSrc: item.coverSrc,
                          kind: section.itemType === 'album' ? 'cover' : 'backdrop',
                        },
                        () =>
                          navigate(`/details/${section.itemType}/${item.id}`, {
                            state: {
                              cachedDetails: item.details,
                              collectionId,
                              libraryType,
                              collectionBackgroundSrc:
                                details?.backgroundSrc ??
                                collection?.backgroundSrc ??
                                collection?.coverSrc,
                            },
                          }),
                      );
                    }}
                  />
                );
              })}
            </NavigationScrollView>
          </FlexBox>
        ))}
      </NavigationScrollView>
      {menuItem && (
        <CardContextMenu
          title={menuItem.item.title}
          previousFocusKey={menuItem.previousFocusKey}
          onClose={() => setMenuItem(null)}
          items={[
            {
              label: t('reorderMode'),
              action: () => setReordering({ itemId: menuItem.item.id }),
            },
          ]}
        />
      )}
    </Page>
  );
}

export default memo(CollectionDetails);
