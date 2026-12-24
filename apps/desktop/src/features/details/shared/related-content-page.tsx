import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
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
  splitLiveAlbums,
} from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import type { TFunction } from 'i18next';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { stopMusic } from '@/features/music-player/hooks/use-music-player-mpv';
import { getSubtitleEditorPath } from '@/features/subtitle-editor';
import { NavigationScrollView } from '@/shared/components/navigation';
import { ListTitle } from '@/shared/components/text';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import ContentCard from '@/shared/components/ui/content-card';
import FlexBox from '@/shared/components/ui/flex-box';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { forgetOrigin, openFromCard } from '@/shared/transitions/card-transition';
import { goToPlayer } from '@/shared/transitions/screen-cover';
import MusicExtraCard from '../collection/music-extra-card';
import { playExtra } from './play-extra';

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
  /** Album of the song this video is the music video of, when it is one of the library. */
  albumId?: string;
  albumTitle?: string;
  albumYear?: string;
  /** The album is a single: its videos go with the ones that have no album. */
  albumIsSingle?: boolean;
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

type ContentSectionKey = 'movies' | 'shows' | 'albums' | 'liveAlbums';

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
      liveAlbums: t('liveAlbums'),
    };
    return titleMap[key];
  }

  const moreTitleMap: Record<ContentSectionKey, string> = {
    movies: t('moreMoviesInCollection'),
    shows: t('moreShowsInCollection'),
    albums: t('moreAlbumsInCollection'),
    liveAlbums: t('liveAlbums'),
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

function getExtraFocusKey(index: number): string {
  return `related-extra-${index}`;
}

function getItemFocusKey(sectionKey: ContentSectionKey, itemId: string): string {
  return `related-${sectionKey}-${itemId}`;
}

/** The extras that are the video of a song: they are split by the album of the song. */
const MUSIC_VIDEO_TYPES = ['video', 'lyrics'];

/** Types that go first: they are the ones that would get lost behind the lists of an album each. */
const FIRST_TYPES = ['live'];

/** The lists of extras. Grouped by type, the title of the list already says what each video is. */
function getExtraSections(extras: MusicExtra[], t: TFunction): ExtraSection[] {
  if (extras.length === 0) return [];

  const getTypeName = (type: string) => t(`extraType.${type}`, { defaultValue: type });
  // Several types share a list: the type goes with the own subtitle of each video
  const withType = (extra: MusicExtra) =>
    [getTypeName(extra.type), extra.subtitle].filter(Boolean).join(' · ');

  if (extras.length <= MAX_EXTRAS_IN_ONE_LIST) {
    const items = extras.map((extra, index) => ({ extra, index, subtitle: withType(extra) }));
    return [{ key: 'extras', title: t('extras'), items }];
  }

  // In the order each type first appears, so the first extra stays the first card
  const byType = new Map<string, ExtraSection>();
  const singles: ExtraSection = { key: 'extras-music-videos', title: t('musicVideos'), items: [] };
  const byAlbum = new Map<string, ExtraSection & { year: number }>();

  extras.forEach((extra, index) => {
    if (!MUSIC_VIDEO_TYPES.includes(extra.type)) {
      const section = byType.get(extra.type) ?? {
        key: `extras-${extra.type}`,
        title: getTypeName(extra.type),
        items: [],
      };
      section.items.push({ extra, index, subtitle: extra.subtitle });
      byType.set(extra.type, section);
      return;
    }

    const item = { extra, index, subtitle: withType(extra) };
    if (!extra.albumId || extra.albumIsSingle) {
      singles.items.push(item);
      return;
    }
    const section = byAlbum.get(extra.albumId) ?? {
      key: `extras-album-${extra.albumId}`,
      title: t('musicVideosOfAlbum', { album: extra.albumTitle }),
      items: [],
      year: Number.parseInt(extra.albumYear ?? '', 10) || 0,
    };
    section.items.push(item);
    byAlbum.set(extra.albumId, section);
  });

  const typeSections = [...byType.entries()];
  const rank = (type: string) => (FIRST_TYPES.includes(type) ? 0 : 1);
  typeSections.sort(([a], [b]) => rank(a) - rank(b));

  // The singles and the videos without album first, then the albums: the ones with more videos
  // first, the newest first among those with as many
  const albumSections = [...byAlbum.values()].sort(
    (a, b) => b.items.length - a.items.length || b.year - a.year,
  );
  return [
    ...typeSections.map(([, section]) => section),
    ...(singles.items.length > 0 ? [singles] : []),
    ...albumSections.map(({ year: _year, ...section }) => section),
  ];
}

/** The element to restore when it still exists, else the first item. */
function resolveInitialFocusKey(
  sections: ContentSection[],
  extras: MusicExtra[],
  initialFocusKey: string | undefined,
): string | undefined {
  if (initialFocusKey) {
    const isItem = sections.some((section) =>
      section.items.some((item) => getItemFocusKey(section.key, item.id) === initialFocusKey),
    );
    const isExtra = extras.some((_, index) => getExtraFocusKey(index) === initialFocusKey);
    if (isItem || isExtra) return initialFocusKey;
  }

  const firstSection = sections[0];
  const firstItem = firstSection?.items[0];
  if (firstItem) return getItemFocusKey(firstSection.key, firstItem.id);
  return extras.length > 0 ? getExtraFocusKey(0) : undefined;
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

  const currentItemTypeFromLibrary = getItemTypeForLibrary(libraryType);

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

  const sections = useMemo<ContentSection[]>(() => {
    if (!collectionContent) return [];

    const { albums, liveAlbums } = splitLiveAlbums(collectionContent.albums);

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
        items: albums,
        itemType: 'album',
        aspectRatio: '1',
        libraryType: LibraryTypes.MUSIC,
      },
      {
        key: 'liveAlbums',
        title: t('liveAlbums'),
        items: liveAlbums,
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

  const hasContent = sections.length > 0 || extras.length > 0;

  const owner: ExtrasOwner = playlistId ? { playlistId } : { collectionId };

  return {
    owner,
    title: playlistId ? playlist?.title : collection?.title,
    collection,
    collectionContent,
    sections,
    extras,
    isLoadingExtras,
    hasContent,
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
  const { owner, title, collectionContent, collection, sections, extras, isLoadingExtras } = data;
  const { collectionId } = owner;
  const extraSections = useMemo(() => getExtraSections(extras, t), [extras, t]);
  const [focusedElementId, setFocusedElementId] = useState<string | undefined>();
  const isAdmin = useIsAdmin();
  const [menuExtra, setMenuExtra] = useState<{
    extra: (typeof extras)[number];
    key: string;
  } | null>(null);
  const hasFocusedRef = useRef(false);

  // The full screen music player handles "back" itself (closing it) while it is open
  const isMusicPlayerOpen = useMusicStore((state) => state.isShown && state.isExpanded);

  useKeyboardBack({
    enabled: isVisible && !isMusicPlayerOpen,
    navigateOnBack: false,
    preAction: onNavigateBack,
    capture: true,
    stopPropagation: true,
  });

  // Going up from the first row closes the page (it comes from below)
  const handleArrowFromCard = useCallback(
    (direction: string, isFirstRow: boolean) => {
      if (direction !== 'up' || !isFirstRow) return true;
      onNavigateBack();
      return false;
    },
    [onNavigateBack],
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
    const isLoadingCollection = !!collectionId && (!collectionContent || !collection);
    if (initialFocusKey && (isLoadingCollection || isLoadingExtras)) return;

    const focusId = resolveInitialFocusKey(sections, extras, initialFocusKey);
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
    collectionId,
    extras,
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
                  audioQuality={section.itemType === 'album' ? item.audioQuality : undefined}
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
                    void playExtra(navigate, extra, owner, title);
                  }}
                  onLongPress={
                    isAdmin
                      ? () => setMenuExtra({ extra, key: getExtraFocusKey(index) })
                      : undefined
                  }
                />
              ))}
            </NavigationScrollView>
          </FlexBox>
        ))}
      </NavigationScrollView>
      {menuExtra && (
        <CardContextMenu
          title={menuExtra.extra.title}
          previousFocusKey={menuExtra.key}
          onClose={() => setMenuExtra(null)}
          items={[
            {
              label: t('seEditSubtitles'),
              action: async () => {
                const { extra } = menuExtra;
                if (useMusicStore.getState().currentSong) await stopMusic();
                await goToPlayer(() =>
                  navigate(
                    getSubtitleEditorPath({
                      path: extra.src,
                      title: title ? `${title} - ${extra.title}` : extra.title,
                      ...owner,
                    }),
                  ),
                );
              },
            },
          ]}
        />
      )}
    </FlexBox>
  );
}

export default memo(RelatedContentPage);
