import {
  useGetCollection,
  useGetCollectionContent,
  useGetCollectionMusicExtras,
  useGetPlaylist,
  useGetPlaylistMusicExtras,
} from '@seerial/api';
import {
  type Collection,
  type ExtrasOwner,
  type ItemType,
  type LibraryItem,
  type LibraryType,
  LibraryTypes,
  type PlayList,
} from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import Title from '@/shared/components/text/title';
import ContentCard from '@/shared/components/ui/content-card';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { forgetOrigin, openFromCard } from '@/shared/transitions/card-transition';
import MusicExtraCard from '../collection/music-extra-card';
import {
  COVER_SIZE,
  cardWidth,
  contentCardRatio,
  POSTER_SIZE,
  VIDEO_ROW_SIZE,
  VIDEO_SIZE,
} from './card-sizes';
import {
  buildContentSections,
  type CollectionContentData,
  type ContentSectionKey,
  type ItemSection,
  type MusicExtra,
} from './content-sections';
import ExtraContextMenu from './extra-context-menu';
import ItemInfo from './item-info';
import { getLibraryItemInfo } from './library-item-info';
import { playExtra } from './play-extra';
import SectionBrowser, { type BrowserSection } from './section-browser';

/** How often the extras are asked again while some thumbnail is being generated. */
const THUMBNAIL_POLL_MS = 2000;

function getExtraFocusKey(index: number): string {
  return `related-extra-${index}`;
}

function getItemFocusKey(sectionKey: ContentSectionKey, itemId: string): string {
  return `related-${sectionKey}-${itemId}`;
}

interface RelatedContentQuery {
  collectionId?: string;
  playlistId?: string;
  currentItemId?: string;
  currentItemType?: ItemType;
  libraryType?: LibraryType;
}

/** What the related page shows. Also tells the details whether there is anything to open. */
export function useRelatedContentData({
  collectionId,
  playlistId,
  currentItemId,
  currentItemType,
  libraryType,
}: RelatedContentQuery) {
  const { t } = useTranslation();
  const { data: collection } = useGetCollection<Collection>(collectionId ?? '', {
    enabled: !!collectionId,
  });

  const { data: collectionContent } = useGetCollectionContent<CollectionContentData>(
    collectionId ?? '',
    {
      enabled: !!collectionId,
    },
  );

  // The extras (videos) are a music collection thing
  const isMusic = libraryType === LibraryTypes.MUSIC || currentItemType === 'album';
  const refetchWhilePending = (query: { state: { data?: MusicExtra[] } }) =>
    query.state.data?.some((extra) => extra.thumbnailPending) ? THUMBNAIL_POLL_MS : false;
  const collectionExtras = useGetCollectionMusicExtras<MusicExtra[]>(collectionId ?? '', {
    enabled: !!collectionId && isMusic,
    refetchInterval: refetchWhilePending,
  });
  // A playlist has no collection: its extras are the ones of its own folder
  const playlistExtras = useGetPlaylistMusicExtras<MusicExtra[]>(playlistId ?? '', {
    enabled: !!playlistId,
    refetchInterval: refetchWhilePending,
  });
  const { data: playlist } = useGetPlaylist<PlayList>(playlistId ?? '', {
    enabled: !!playlistId,
  });
  const { data: musicExtras, isLoading: isLoadingExtras } = playlistId
    ? playlistExtras
    : collectionExtras;
  const extras = useMemo(() => musicExtras ?? [], [musicExtras]);

  const sections = useMemo(
    () =>
      buildContentSections({
        content: collectionContent,
        extras,
        libraryType: libraryType ?? (currentItemType === 'album' ? LibraryTypes.MUSIC : undefined),
        currentItemId,
        t,
      }),
    [collectionContent, extras, libraryType, currentItemType, currentItemId, t],
  );

  const owner: ExtrasOwner = playlistId ? { playlistId } : { collectionId };

  return {
    owner,
    title: playlistId ? playlist?.title : collection?.title,
    collection,
    collectionContent,
    sections,
    extras,
    isLoadingExtras,
    hasContent: sections.length > 0,
  };
}

export type RelatedContentData = ReturnType<typeof useRelatedContentData>;

interface RelatedContentPageProps {
  data: RelatedContentData;
  isVisible: boolean;
  /** Focus this element instead of the first one when the page opens (coming back to it). */
  initialFocusKey?: string;
  /** Called with the focus key and id of the item about to be opened; `true`: replace the current entry of the history. */
  onOpenItem?: (focusKey: string, itemId: string) => boolean;
  /** Called with the focus key of the extra about to be played. */
  onPlayExtra?: (focusKey: string) => void;
  onNavigateBack: () => void;
}

function RelatedContentPage({
  data,
  isVisible,
  initialFocusKey,
  onOpenItem,
  onPlayExtra,
  onNavigateBack,
}: RelatedContentPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { owner, title, collectionContent, collection, sections, isLoadingExtras } = data;
  const { collectionId } = owner;
  const isAdmin = useIsAdmin();
  const [menuExtra, setMenuExtra] = useState<{ extra: MusicExtra; key: string } | null>(null);

  // The full screen music player handles "back" itself (closing it) while it is open
  const isMusicPlayerOpen = useMusicStore((state) => state.isShown && state.isExpanded);

  useKeyboardBack({
    enabled: isVisible && !isMusicPlayerOpen,
    navigateOnBack: false,
    preAction: onNavigateBack,
    capture: true,
    stopPropagation: true,
  });

  const openItem = (section: ItemSection, item: LibraryItem) => {
    const focusKey = getItemFocusKey(section.key, item.id);
    const replace = onOpenItem?.(focusKey, item.id);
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
        // Same state the library grid gives to the details pages
        navigate(`/details/${section.itemType}/${item.id}`, {
          state: {
            cachedDetails: item.details,
            collectionId,
            // The album page falls back to the collection's background
            collectionBackgroundSrc: collection?.backgroundSrc ?? collection?.coverSrc,
            libraryType: section.libraryType,
            numberOfItems: item.numberOfItems,
            currentSeasonNumber: item.currentSeasonNumber,
            collageImages: item.images,
          },
          replace,
        }),
    );
    // The page that has this card is replaced: there is no card to go back to
    if (replace) forgetOrigin(section.itemType, item.id);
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
              items: section.items.map((item) => ({
                focusKey: getItemFocusKey(section.key, item.id),
                info: <ItemInfo {...getLibraryItemInfo(item, section.itemType, t)} />,
                render: (handlers, isSelected) => (
                  <ContentCard
                    customKey={getItemFocusKey(section.key, item.id)}
                    title={item.title}
                    subtitle={item.years}
                    hasDolbyAtmos={section.itemType === 'album' && !!item.hasDolbyAtmos}
                    audioQuality={section.itemType === 'album' ? item.audioQuality : undefined}
                    imgSrc={item.coverSrc ?? ''}
                    width={cardWidth(
                      section.itemType === 'album' ? COVER_SIZE : POSTER_SIZE,
                      isSelected,
                    )}
                    aspectRatio={contentCardRatio(
                      section.itemType === 'album' ? COVER_SIZE : POSTER_SIZE,
                    )}
                    noInfo
                    resizes
                    {...handlers}
                    action={() => openItem(section, item)}
                  />
                ),
              })),
            },
          ]
        : section.rows.map((row) => ({
            key: row.key,
            title: section.rows.length > 1 ? row.title : undefined,
            size: section.rows.length > 1 ? VIDEO_ROW_SIZE : VIDEO_SIZE,
            items: row.items.map(({ extra, index, subtitle }) => ({
              focusKey: getExtraFocusKey(index),
              // The card has its own texts under the picture
              info: null,
              render: (handlers, isSelected) => (
                <MusicExtraCard
                  customKey={getExtraFocusKey(index)}
                  thumbnailSrc={extra.thumbnailSrc}
                  title={extra.title}
                  subtitle={subtitle}
                  width={cardWidth(
                    section.rows.length > 1 ? VIDEO_ROW_SIZE : VIDEO_SIZE,
                    isSelected,
                  )}
                  {...handlers}
                  action={() => {
                    onPlayExtra?.(getExtraFocusKey(index));
                    void playExtra(navigate, extra, owner, title);
                  }}
                  onLongPress={
                    isAdmin
                      ? () => setMenuExtra({ extra, key: getExtraFocusKey(index) })
                      : undefined
                  }
                />
              ),
            })),
          })),
  }));

  return (
    <>
      <SectionBrowser
        header={<Title className="text-[7dvh]!">{t('relatedContent')}</Title>}
        sections={browserSections}
        isActive={isVisible}
        initialFocusKey={initialFocusKey}
        // Restoring a focus: wait for all the content, not just the part that loaded first
        isLoading={(!!collectionId && (!collectionContent || !collection)) || isLoadingExtras}
        // It comes from below: going up from the first list closes it
        onExitUp={onNavigateBack}
      />
      {menuExtra && (
        <ExtraContextMenu
          extra={menuExtra.extra}
          focusKey={menuExtra.key}
          owner={owner}
          ownerTitle={title}
          onClose={() => setMenuExtra(null)}
        />
      )}
    </>
  );
}

export default memo(RelatedContentPage);
