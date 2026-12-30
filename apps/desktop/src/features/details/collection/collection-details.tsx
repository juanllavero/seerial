import { useGetCollectionContent, useReorderCollectionContent } from '@seerial/api';
import type { Collection, DetailsData, LibraryItem, LibraryType } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useDataStore, useGradientStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import {
  type CardSize,
  COVER_SIZE,
  cardWidth,
  contentCardRatio,
  POSTER_SIZE,
  VIDEO_ROW_SIZE,
  VIDEO_SIZE,
} from '@/features/details/shared/card-sizes';
import {
  buildContentSections,
  type CollectionContentData,
  type ExtraRow,
  type ItemSection,
  type MusicExtra,
} from '@/features/details/shared/content-sections';
import ExtraContextMenu from '@/features/details/shared/extra-context-menu';
import ItemInfo from '@/features/details/shared/item-info';
import { getLibraryItemInfo } from '@/features/details/shared/library-item-info';
import { playExtra } from '@/features/details/shared/play-extra';
import { useRelatedContentData } from '@/features/details/shared/related-content-page';
import SectionBrowser, {
  type BrowserCardHandlers,
  type BrowserSection,
} from '@/features/details/shared/section-browser';
import { useCollectionAlbumsMetadata } from '@/features/details/shared/use-online-metadata';
import GradientBackground from '@/shared/components/backgrounds/gradient-background';
import PageBackground from '@/shared/components/backgrounds/page-background';
import { NavigationContainer } from '@/shared/components/navigation';
import Secondary from '@/shared/components/text/secondary';
import Title from '@/shared/components/text/title';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import ContentCard, { type ReorderingArrows } from '@/shared/components/ui/content-card';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import {
  openFromCard,
  reportPageBackdrop,
  useCardEntering,
  useRiseBase,
} from '@/shared/transitions/card-transition';
import MusicExtraCard from './music-extra-card';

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
  const backgroundSrc = details?.backgroundSrc ?? collection?.backgroundSrc;

  return (
    <div className="relative h-screen w-screen overflow-hidden">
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
      <PageBackground imageSrc={backgroundSrc} />
      <NavigationContainer className="absolute inset-0 z-10" isFocusBoundary>
        <CollectionDetailsContent
          collectionId={collectionId}
          collection={collection}
          isLoading={isLoading}
          details={details}
          libraryType={libraryType}
          collageImages={collageImages}
        />
      </NavigationContainer>
    </div>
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
  const isEntering = useCardEntering();
  const riseBaseMs = useRiseBase();
  const riseStyle = isEntering ? { ['--rise-delay' as string]: `${riseBaseMs}ms` } : undefined;
  const isAdmin = useIsAdmin();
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

  const { owner, extras, isLoadingExtras } = useRelatedContentData({ collectionId, libraryType });
  const sections = useMemo(
    () => buildContentSections({ content: collectionContent, extras, libraryType, t }),
    [collectionContent, extras, libraryType, t],
  );

  // The cards are memoized and keep the handler of their last render: read the latest state
  // from refs so that consecutive moves always start from the order already shown
  const collectionContentRef = useRef(collectionContent);
  collectionContentRef.current = collectionContent;
  const itemSections = useMemo(
    () => sections.filter((section) => section.kind === 'items'),
    [sections],
  );
  const itemSectionsRef = useRef(itemSections);
  itemSectionsRef.current = itemSections;

  const handleReorderMove = useCallback(
    async (itemId: string, direction: 'left' | 'right') => {
      const content = collectionContentRef.current;
      const section = itemSectionsRef.current.find((candidate) =>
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
      itemSectionsRef.current = itemSectionsRef.current.map((candidate) =>
        candidate === section ? { ...candidate, items: reorderedSection } : candidate,
      );
      setOrderOverride((current) => ({
        ...current,
        [contentKey]: nextFull.map((item) => item.id),
      }));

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

  // Back to the page, on the card it was left from
  const [initialFocusKey] = useState(() => lastFocusedElementId ?? undefined);
  const [menuExtra, setMenuExtra] = useState<{ extra: MusicExtra; key: string } | null>(null);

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

  const title = details?.title ?? collection?.title ?? '';

  const openItem = (section: ItemSection, item: LibraryItem, focusKey: string) => {
    if (reordering) {
      if (reordering.itemId === item.id) setReordering(null);
      return;
    }
    openFromCard(
      {
        focusKey,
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
            libraryType: section.libraryType,
            collectionBackgroundSrc: backgroundSrc ?? collection?.coverSrc,
          },
        }),
    );
  };

  const renderItem = (section: ItemSection, item: LibraryItem) => {
    const focusKey = `${section.key}-${item.id}`;
    const isMoving = reordering?.itemId === item.id;
    return {
      focusKey,
      info: <ItemInfo {...getLibraryItemInfo(item, section.itemType, t)} />,
      render: ({ onFocus, onArrowPress }: BrowserCardHandlers, isSelected: boolean) => (
        <ContentCard
          customKey={focusKey}
          title={item.title}
          subtitle={item.years}
          hasDolbyAtmos={section.itemType === 'album' && !!item.hasDolbyAtmos}
          audioQuality={section.itemType === 'album' ? item.audioQuality : undefined}
          imgSrc={item.images?.length === 1 ? item.images[0] : (item.coverSrc ?? '')}
          collageImages={item.images && item.images.length > 1 ? item.images : undefined}
          defaultImageSrc={
            section.itemType === 'album' ? '/img/songDefault.png' : '/img/fileNotFound.jpg'
          }
          width={cardWidth(section.itemType === 'album' ? COVER_SIZE : POSTER_SIZE, isSelected)}
          aspectRatio={contentCardRatio(section.itemType === 'album' ? COVER_SIZE : POSTER_SIZE)}
          noInfo
          resizes
          onFocus={() => {
            onFocus();
            setLastFocusedElementId(focusKey);
          }}
          onArrowPress={onArrowPress}
          onLongPress={
            isAdmin && !reordering
              ? () => setMenuItem({ item, previousFocusKey: focusKey })
              : undefined
          }
          isReordering={isMoving}
          reorderingArrows={isMoving ? getReorderingArrows(section.items, item.id) : undefined}
          onReorderMove={
            isMoving
              ? (direction) => {
                  if (direction === 'left' || direction === 'right') {
                    void handleReorderMove(item.id, direction);
                  }
                }
              : undefined
          }
          action={() => openItem(section, item, focusKey)}
        />
      ),
    };
  };

  const renderExtra = ({ extra, index, subtitle }: ExtraRow['items'][number], size: CardSize) => {
    const focusKey = `extra-${collectionId}-${index}`;
    return {
      focusKey,
      // The card has its own texts under the picture
      info: null,
      render: ({ onFocus, onArrowPress }: BrowserCardHandlers, isSelected: boolean) => (
        <MusicExtraCard
          customKey={focusKey}
          thumbnailSrc={extra.thumbnailSrc}
          title={extra.title}
          subtitle={subtitle}
          width={cardWidth(size, isSelected)}
          onFocus={() => {
            onFocus();
            setLastFocusedElementId(focusKey);
          }}
          onArrowPress={onArrowPress}
          action={() => void playExtra(navigate, extra, owner, collection?.title)}
          onLongPress={isAdmin ? () => setMenuExtra({ extra, key: focusKey }) : undefined}
        />
      ),
    };
  };

  const browserSections: BrowserSection[] = sections.map((section) => ({
    key: section.key,
    title: section.title,
    rows:
      section.kind === 'items'
        ? [
            {
              key: section.key,
              size: section.itemType === 'album' ? COVER_SIZE : POSTER_SIZE,
              items: section.items.map((item) => renderItem(section, item)),
            },
          ]
        : section.rows.map((row) => {
            const size = section.rows.length > 1 ? VIDEO_ROW_SIZE : VIDEO_SIZE;
            return {
              key: row.key,
              title: row.title,
              size,
              items: row.items.map((item) => renderExtra(item, size)),
            };
          }),
  }));

  return (
    <>
      <SectionBrowser
        header={
          <div className={`flex flex-col gap-[1dvh] ${isEntering ? 'rise' : ''}`} style={riseStyle}>
            <div className="font-bold text-[2dvh] text-stone-100/55 uppercase tracking-[0.2em]">
              {t('collectionLabel')}
            </div>
            <Title
              // Room inside for the tails of letters like g (the clamp cuts whatever leaves the line),
              // given back outside so that the texts around stay close
              className="-mt-[0.08em] -mb-[0.2em] line-clamp-1 w-full pb-[0.08em] leading-[1.25]"
              // About 0.6em per letter: the size that fits them all in the width of the header
              style={{ fontSize: `clamp(5dvh, ${140 / Math.max(title.length, 1)}vw, 11dvh)` }}
            >
              {title}
            </Title>
            <Secondary>
              {[getCollectionYears(details?.year), buildContentSummary(t, collectionContent)]
                .filter(Boolean)
                .join(' · ')}
            </Secondary>
          </div>
        }
        sections={browserSections}
        initialFocusKey={initialFocusKey}
        isLoading={!fetchedContent || isLoadingExtras}
      />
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
      {menuExtra && (
        <ExtraContextMenu
          extra={menuExtra.extra}
          focusKey={menuExtra.key}
          owner={owner}
          ownerTitle={collection?.title}
          onClose={() => setMenuExtra(null)}
        />
      )}
    </>
  );
}

export default memo(CollectionDetails);
