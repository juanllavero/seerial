import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import {
  useGetCollection,
  useGetCollectionContent,
  useGetCollectionMusicExtras,
} from '@seerial/api';
import {
  type Collection,
  type ItemType,
  type LibraryItem,
  type LibraryType,
  LibraryTypes,
} from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import type { TFunction } from 'i18next';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { NavigationScrollView } from '@/shared/components/navigation';
import { ListTitle } from '@/shared/components/text';
import ContentCard from '@/shared/components/ui/content-card';
import FlexBox from '@/shared/components/ui/flex-box';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { forgetOrigin, openFromCard } from '@/shared/transitions/card-transition';
import { goToPlayer } from '@/shared/transitions/screen-cover';
import MusicExtraCard from '../collection/music-extra-card';
import RelatedSongsSection from './related-songs-section';

interface CollectionContentData {
  movies: LibraryItem[];
  series: LibraryItem[];
  albums: LibraryItem[];
}

interface MusicExtra {
  title: string;
  subtitle?: string;
  year?: number;
  src: string;
  type: string;
  thumbnailSrc?: string;
  thumbnailPending?: boolean;
}

/** How often the extras are asked again while some thumbnail is being generated. */
const THUMBNAIL_POLL_MS = 2000;

/** Up to this many extras go in a single list; with more, there is one list per type. */
const MAX_EXTRAS_IN_ONE_LIST = 5;

interface ExtraSection {
  key: string;
  title: string;
  /** `index`: position among all the extras, what their focus key is made of. */
  items: { extra: MusicExtra; index: number; subtitle?: string }[];
}

type ContentSectionKey = 'movies' | 'shows' | 'albums';

interface ContentSection {
  key: ContentSectionKey;
  title: string;
  items: LibraryItem[];
  itemType: ItemType;
  aspectRatio: string;
  libraryType: LibraryType;
}

function getSectionTitle(
  key: ContentSectionKey,
  isCurrentType: boolean,
  t: (key: string) => string,
): string {
  if (!isCurrentType) {
    const titleMap: Record<ContentSectionKey, string> = {
      movies: t('movies'),
      shows: t('shows'),
      albums: t('albums'),
    };
    return titleMap[key];
  }

  const moreTitleMap: Record<ContentSectionKey, string> = {
    movies: t('moreMoviesInCollection'),
    shows: t('moreShowsInCollection'),
    albums: t('moreAlbumsInCollection'),
  };
  return moreTitleMap[key];
}

function getItemTypeForLibrary(libraryType: LibraryType | undefined): ItemType | undefined {
  switch (libraryType) {
    case LibraryTypes.MOVIES:
      return 'movie';
    case LibraryTypes.SHOWS:
      return 'series';
    case LibraryTypes.MUSIC:
      return 'album';
    default:
      return undefined;
  }
}

function getFirstRelatedSongFocusId(
  albums: Collection['albums'] | undefined,
  songs: Collection['songs'] | undefined,
) {
  if (!albums?.length || !songs?.length) {
    return undefined;
  }

  const albumIds = new Set(albums.map((album) => album.id));
  const firstSongWithAlbum = songs.find((song) => !!song.albumId && albumIds.has(song.albumId));

  return firstSongWithAlbum ? `related-song-${firstSongWithAlbum.id}` : undefined;
}

function getExtraFocusKey(index: number): string {
  return `related-extra-${index}`;
}

function getItemFocusKey(sectionKey: ContentSectionKey, itemId: string): string {
  return `related-${sectionKey}-${itemId}`;
}

/** The lists of extras. Grouped by type, the title of the list already says what each video is. */
function getExtraSections(extras: MusicExtra[], t: TFunction): ExtraSection[] {
  if (extras.length === 0) return [];

  const getTypeName = (type: string) => t(`extraType.${type}`, { defaultValue: type });

  if (extras.length <= MAX_EXTRAS_IN_ONE_LIST) {
    const items = extras.map((extra, index) => ({
      extra,
      index,
      // The only list says nothing about each video: the type goes with its own subtitle
      subtitle: [getTypeName(extra.type), extra.subtitle].filter(Boolean).join(' · '),
    }));
    return [{ key: 'extras', title: t('extras'), items }];
  }

  // In the order each type first appears, so the first extra stays the first card
  const sections = new Map<string, ExtraSection>();
  extras.forEach((extra, index) => {
    const section = sections.get(extra.type) ?? {
      key: `extras-${extra.type}`,
      title: getTypeName(extra.type),
      items: [],
    };
    section.items.push({ extra, index, subtitle: extra.subtitle });
    sections.set(extra.type, section);
  });
  return [...sections.values()];
}

function getExtraPlayerPath(
  extra: MusicExtra,
  collectionId: string,
  collectionTitle: string | undefined,
): string {
  const params = new URLSearchParams({
    path: extra.src,
    collectionId,
    title: collectionTitle ? `${collectionTitle} - ${extra.title}` : extra.title,
  });
  if (extra.subtitle) params.set('subtitle', extra.subtitle);
  // A subtitle that is just the year already shows it
  if (extra.year && extra.subtitle !== String(extra.year)) params.set('year', String(extra.year));

  return `/video-player/file?${params}`;
}

/** The element to restore when it still exists, else the first song, else the first item. */
function resolveInitialFocusKey(
  sections: ContentSection[],
  songs: NonNullable<Collection['songs']>,
  firstSongFocusId: string | undefined,
  extras: MusicExtra[],
  initialFocusKey: string | undefined,
): string | undefined {
  if (initialFocusKey) {
    const isItem = sections.some((section) =>
      section.items.some((item) => getItemFocusKey(section.key, item.id) === initialFocusKey),
    );
    const isSong = songs.some((song) => `related-song-${song.id}` === initialFocusKey);
    const isExtra = extras.some((_, index) => getExtraFocusKey(index) === initialFocusKey);
    if (isItem || isSong || isExtra) return initialFocusKey;
  }

  const firstSection = sections[0];
  const firstItem = firstSection?.items[0];
  return (
    firstSongFocusId ??
    (firstItem ? getItemFocusKey(firstSection.key, firstItem.id) : undefined) ??
    (extras.length > 0 ? getExtraFocusKey(0) : undefined)
  );
}

interface RelatedContentQuery {
  collectionId?: string;
  currentItemId?: string;
  currentItemType?: ItemType;
  libraryType?: LibraryType;
}

/** What the related page shows. Also tells the details whether there is anything to open. */
export function useRelatedContentData({
  collectionId,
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

  const currentItemTypeFromLibrary = getItemTypeForLibrary(libraryType);

  // The extras (videos) are a music collection thing
  const isMusic = libraryType === LibraryTypes.MUSIC || currentItemType === 'album';
  const { data: musicExtras, isLoading: isLoadingExtras } = useGetCollectionMusicExtras<MusicExtra[]>(collectionId ?? '', {
    enabled: !!collectionId && isMusic,
    refetchInterval: (query) =>
      query.state.data?.some((extra) => extra.thumbnailPending) ? THUMBNAIL_POLL_MS : false,
  });
  const extras = useMemo(() => musicExtras ?? [], [musicExtras]);

  const sections = useMemo<ContentSection[]>(() => {
    if (!collectionContent) return [];

    const allSections: ContentSection[] = [
      {
        key: 'movies',
        title: getSectionTitle(
          'movies',
          currentItemType === 'movie' || currentItemTypeFromLibrary === 'movie',
          t,
        ),
        items: collectionContent.movies,
        itemType: 'movie',
        aspectRatio: '2/3',
        libraryType: LibraryTypes.MOVIES,
      },
      {
        key: 'shows',
        title: getSectionTitle(
          'shows',
          currentItemType === 'series' || currentItemTypeFromLibrary === 'series',
          t,
        ),
        items: collectionContent.series,
        itemType: 'series',
        aspectRatio: '2/3',
        libraryType: LibraryTypes.SHOWS,
      },
      {
        key: 'albums',
        title: getSectionTitle(
          'albums',
          currentItemType === 'album' || currentItemTypeFromLibrary === 'album',
          t,
        ),
        items: collectionContent.albums,
        itemType: 'album',
        aspectRatio: '1',
        libraryType: LibraryTypes.MUSIC,
      },
    ];

    // In the collection page itself (no current item) its own list already shows the content of
    // the library it came from: the related page only adds the other types
    const isCollectionPage = !currentItemId && !currentItemType;

    return allSections.reduce<ContentSection[]>((acc, section) => {
      if (isCollectionPage && section.itemType === currentItemTypeFromLibrary) return acc;
      const newSection = {
        ...section,
        items:
          currentItemId && section.itemType === currentItemType
            ? section.items.filter((item) => item.id !== currentItemId)
            : section.items,
      };
      if (newSection.items.length > 0) {
        acc.push(newSection);
      }
      return acc;
    }, []);
  }, [collectionContent, currentItemId, currentItemType, currentItemTypeFromLibrary, t]);

  const albums = useMemo(() => collection?.albums ?? [], [collection?.albums]);
  const collectionSongs = useMemo(() => collection?.songs ?? [], [collection?.songs]);
  const firstSongFocusId = useMemo(
    () => getFirstRelatedSongFocusId(collection?.albums, collection?.songs),
    [collection?.albums, collection?.songs],
  );

  const hasContent = sections.length > 0 || firstSongFocusId !== undefined || extras.length > 0;

  return {
    collection,
    collectionContent,
    sections,
    albums,
    collectionSongs,
    firstSongFocusId,
    extras,
    isLoadingExtras,
    hasContent,
  };
}

export type RelatedContentData = ReturnType<typeof useRelatedContentData>;

interface RelatedContentPageProps {
  collectionId: string;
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
  collectionId,
  data,
  isVisible,
  initialFocusKey,
  onOpenItem,
  onPlayExtra,
  onNavigateBack,
}: RelatedContentPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    collectionContent,
    collection,
    sections,
    albums,
    collectionSongs,
    firstSongFocusId,
    extras,
    isLoadingExtras,
  } = data;
  const extraSections = useMemo(() => getExtraSections(extras, t), [extras, t]);
  const [focusedElementId, setFocusedElementId] = useState<string | undefined>();
  const hasFocusedRef = useRef(false);
  const lastFocusedSongIdRef = useRef<string | undefined>(undefined);

  // The full screen music player handles "back" itself (closing it) while it is open
  const isMusicPlayerOpen = useMusicStore((state) => state.isShown && state.isExpanded);

  useKeyboardBack({
    enabled: isVisible && !isMusicPlayerOpen,
    navigateOnBack: false,
    preAction: onNavigateBack,
    capture: true,
    stopPropagation: true,
  });

  // Going up from the first song closes the page (it comes from below)
  const handleArrowFromSongs = useCallback(
    (direction: string, index: number) => {
      if (direction === 'up' && index === 0) {
        onNavigateBack();
        return false;
      }
      return true;
    },
    [onNavigateBack],
  );

  // Up from the first row goes to the songs, if there are; without them it closes the page
  const handleArrowFromCard = useCallback(
    (direction: string, isFirstRow: boolean) => {
      if (direction !== 'up' || !isFirstRow) return true;

      const songFocusId = lastFocusedSongIdRef.current ?? firstSongFocusId;
      if (songFocusId) {
        setFocusedElementId(songFocusId);
        setFocus(songFocusId);
      } else {
        onNavigateBack();
      }
      return false;
    },
    [firstSongFocusId, onNavigateBack],
  );

  // Reset focus guard when the page is hidden so it re-focuses on next open
  useEffect(() => {
    if (!isVisible) {
      hasFocusedRef.current = false;
    }
  }, [isVisible]);

  // Focus the first element when the page becomes visible
  useEffect(() => {
    if (!isVisible || hasFocusedRef.current) return;
    // Restoring a focus: wait for all the content, not just the part that loaded first
    if (initialFocusKey && (!collectionContent || !collection || isLoadingExtras)) return;

    const focusId = resolveInitialFocusKey(
      sections,
      collectionSongs,
      firstSongFocusId,
      extras,
      initialFocusKey,
    );
    if (!focusId) return;

    hasFocusedRef.current = true;
    setFocusedElementId(focusId);

    const frame = window.requestAnimationFrame(() => {
      setFocus(focusId);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [
    collection,
    collectionContent,
    collectionSongs,
    extras,
    firstSongFocusId,
    initialFocusKey,
    isLoadingExtras,
    isVisible,
    sections,
  ]);

  return (
    <FlexBox
      direction="column"
      width="100dvw"
      height="100dvh"
      padding="4dvh 0 2dvh 0"
      className="overflow-hidden"
    >
      <NavigationScrollView
        direction="vertical"
        className="w-full min-h-0 gap-6 px-[4dvw] pb-[5dvh]"
        scrollMode="center"
        focusedElementId={focusedElementId}
        isRestoringFocus={false}
      >
        {collectionSongs.length > 0 && (
          <RelatedSongsSection
            albums={albums}
            songs={collectionSongs}
            onSongFocus={(id) => {
              const songFocusId = `related-song-${id}`;
              lastFocusedSongIdRef.current = songFocusId;
              setFocusedElementId(songFocusId);
            }}
            onArrowPress={handleArrowFromSongs}
          />
        )}
        {sections.map((section, sectionIndex) => (
          <FlexBox
            key={section.key}
            direction="column"
            gap={1.5}
            width="100%"
            css={{ minWidth: 0 }}
          >
            <ListTitle>{section.title}</ListTitle>

            <NavigationScrollView
              direction="horizontal"
              className="z-10 w-full min-w-0 gap-(--card-gap)"
              scrollMode="center"
              focusedElementId={focusedElementId}
              isRestoringFocus={false}
            >
              {section.items.map((item) => (
                <ContentCard
                  key={item.id}
                  customKey={getItemFocusKey(section.key, item.id)}
                  title={item.title}
                  subtitle={item.years}
                  hasDolbyAtmos={section.itemType === 'album' && !!item.hasDolbyAtmos}
                  imgSrc={item.coverSrc ?? ''}
                  width="25vh"
                  aspectRatio={section.aspectRatio}
                  onFocus={() => {
                    setFocusedElementId(getItemFocusKey(section.key, item.id));
                  }}
                  onArrowPress={(direction) => handleArrowFromCard(direction, sectionIndex === 0)}
                  action={() => {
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
                            collectionBackgroundSrc:
                              collection?.backgroundSrc ?? collection?.coverSrc,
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
                  }}
                />
              ))}
            </NavigationScrollView>
          </FlexBox>
        ))}
        {extraSections.map((extraSection, sectionIndex) => (
          <FlexBox
            key={extraSection.key}
            direction="column"
            gap={1.5}
            width="100%"
            css={{ minWidth: 0 }}
          >
            <ListTitle>{extraSection.title}</ListTitle>

            <NavigationScrollView
              direction="horizontal"
              className="z-10 w-full min-w-0 gap-(--card-gap)"
              scrollMode="center"
              focusedElementId={focusedElementId}
              isRestoringFocus={false}
            >
              {extraSection.items.map(({ extra, index, subtitle }) => (
                <MusicExtraCard
                  key={`extra-${extra.src}`}
                  customKey={getExtraFocusKey(index)}
                  thumbnailSrc={extra.thumbnailSrc}
                  title={extra.title}
                  subtitle={subtitle}
                  width="30vh"
                  onFocus={() => setFocusedElementId(getExtraFocusKey(index))}
                  onArrowPress={(direction) =>
                    handleArrowFromCard(direction, sections.length === 0 && sectionIndex === 0)
                  }
                  action={() => {
                    onPlayExtra?.(getExtraFocusKey(index));
                    void goToPlayer(() =>
                      navigate(getExtraPlayerPath(extra, collectionId, collection?.title)),
                    );
                  }}
                />
              ))}
            </NavigationScrollView>
          </FlexBox>
        ))}
      </NavigationScrollView>
    </FlexBox>
  );
}

export default memo(RelatedContentPage);
