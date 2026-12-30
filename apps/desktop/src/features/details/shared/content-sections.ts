import {
  type ItemType,
  type LibraryItem,
  type LibraryType,
  LibraryTypes,
  splitLiveAlbums,
} from '@seerial/domain';
import type { TFunction } from 'i18next';

export interface CollectionContentData {
  movies: LibraryItem[];
  series: LibraryItem[];
  albums: LibraryItem[];
}

export interface MusicExtra {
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

export type ContentSectionKey = 'singles' | 'albums' | 'liveAlbums' | 'movies' | 'shows';

export interface ItemSection {
  kind: 'items';
  key: ContentSectionKey;
  title: string;
  items: LibraryItem[];
  itemType: ItemType;
  libraryType: LibraryType;
}

export interface ExtraSection {
  kind: 'extras';
  key: string;
  title: string;
  /** Lists one under the other: only the music videos have several. */
  rows: ExtraRow[];
}

export interface ExtraRow {
  key: string;
  title?: string;
  /** `index`: position among all the extras, what their focus key is made of. */
  items: { extra: MusicExtra; index: number; subtitle?: string }[];
}

export type ContentSection = ItemSection | ExtraSection;

/** The extras that are the video of a song: they are split by the album of the song. */
const MUSIC_VIDEO_TYPES = ['video', 'lyrics'];

/** Types of extras that go first. */
const FIRST_TYPES = ['live'];

function isSingleAlbum(album: LibraryItem): boolean {
  const title = typeof album.title === 'string' ? album.title.toLowerCase() : '';
  return title.includes('single') || title.includes('sigle') || album.numberOfItems < 4;
}

function getOrder(libraryType: LibraryType | undefined): ContentSectionKey[] {
  const music: ContentSectionKey[] = ['singles', 'albums', 'liveAlbums'];
  if (libraryType === LibraryTypes.MUSIC) return [...music, 'movies', 'shows'];
  if (libraryType === LibraryTypes.MOVIES) return ['movies', 'shows', ...music];
  return ['shows', 'movies', ...music];
}

function getItemSections(
  content: CollectionContentData,
  libraryType: LibraryType | undefined,
  t: TFunction,
): ItemSection[] {
  const { albums, liveAlbums } = splitLiveAlbums(content.albums);
  // Only music libraries tell singles apart
  const isMusic = libraryType === LibraryTypes.MUSIC;
  const music = { kind: 'items', itemType: 'album', libraryType: LibraryTypes.MUSIC } as const;

  const byKey: Record<ContentSectionKey, ItemSection> = {
    singles: {
      ...music,
      key: 'singles',
      title: t('singles'),
      items: isMusic ? albums.filter(isSingleAlbum) : [],
    },
    albums: {
      ...music,
      key: 'albums',
      title: t('albums'),
      items: isMusic ? albums.filter((album) => !isSingleAlbum(album)) : albums,
    },
    liveAlbums: { ...music, key: 'liveAlbums', title: t('liveAlbums'), items: liveAlbums },
    movies: {
      kind: 'items',
      key: 'movies',
      title: t('movies'),
      items: content.movies,
      itemType: 'movie',
      libraryType: LibraryTypes.MOVIES,
    },
    shows: {
      kind: 'items',
      key: 'shows',
      title: t('shows'),
      items: content.series,
      itemType: 'series',
      libraryType: LibraryTypes.SHOWS,
    },
  };

  return getOrder(libraryType).map((key) => byKey[key]);
}

/** One section per type of video. The music videos are one, with a list per album. */
function getExtraSections(extras: MusicExtra[], t: TFunction): ExtraSection[] {
  const getTypeName = (type: string) => t(`extraType.${type}`, { defaultValue: type });
  const byType = new Map<string, ExtraRow>();
  const singles: ExtraRow = { key: 'music-videos', title: t('musicVideos'), items: [] };
  const byAlbum = new Map<string, ExtraRow & { year: number }>();

  extras.forEach((extra, index) => {
    if (!MUSIC_VIDEO_TYPES.includes(extra.type)) {
      const row = byType.get(extra.type) ?? { key: `extras-${extra.type}`, items: [] };
      row.items.push({ extra, index, subtitle: extra.subtitle });
      byType.set(extra.type, row);
      return;
    }

    // Both types share the lists: the type goes with the own subtitle of each video
    const subtitle = [getTypeName(extra.type), extra.subtitle].filter(Boolean).join(' · ');
    const item = { extra, index, subtitle };
    if (!extra.albumId || extra.albumIsSingle) {
      singles.items.push(item);
      return;
    }
    const row = byAlbum.get(extra.albumId) ?? {
      key: `music-videos-${extra.albumId}`,
      title: t('musicVideosOfAlbum', { album: extra.albumTitle }),
      items: [],
      year: Number.parseInt(extra.albumYear ?? '', 10) || 0,
    };
    row.items.push(item);
    byAlbum.set(extra.albumId, row);
  });

  const rank = (type: string) => (FIRST_TYPES.includes(type) ? 0 : 1);
  const sections: ExtraSection[] = [...byType.entries()]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([type, row]) => ({
      kind: 'extras',
      key: row.key,
      title: getTypeName(type),
      rows: [row],
    }));

  // The singles and the videos without album first, then the albums: the ones with more videos
  // first, the newest first among those with as many
  const albumRows = [...byAlbum.values()]
    .sort((a, b) => b.items.length - a.items.length || b.year - a.year)
    .map(({ year: _year, ...row }) => row);
  const musicVideoRows = [...(singles.items.length > 0 ? [singles] : []), ...albumRows];
  if (musicVideoRows.length > 0) {
    sections.push({
      kind: 'extras',
      key: 'extras-music-videos',
      title: t('musicVideos'),
      rows: musicVideoRows,
    });
  }
  return sections;
}

/** The lists of a collection, without the empty ones and without the item of the current page. */
export function buildContentSections({
  content,
  extras,
  libraryType,
  currentItemId,
  t,
}: {
  content: CollectionContentData | undefined;
  extras: MusicExtra[];
  libraryType: LibraryType | undefined;
  currentItemId?: string;
  t: TFunction;
}): ContentSection[] {
  const itemSections = content ? getItemSections(content, libraryType, t) : [];
  return [
    ...itemSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => item.id !== currentItemId),
      }))
      .filter((section) => section.items.length > 0),
    ...getExtraSections(extras, t),
  ];
}
