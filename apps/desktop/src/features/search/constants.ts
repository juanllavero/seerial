import type { LibrarySearchItem, LibrarySearchItemType } from '@seerial/domain';

export const SEARCH_FOCUS_PREFIX = 'search-';
export const SEARCH_KEY_FOCUS_PREFIX = 'search-key-';
export const SEARCH_RESULT_FOCUS_PREFIX = 'search-result-';
export const SEARCH_SIDE_FOCUS_PREFIX = 'search-side-';

/** Columns of the on-screen keyboard grid: 36 characters fit in a 6 × 6 grid. */
export const KEYBOARD_COLUMNS = 6;
export const KEYBOARD_CHARACTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'.split('');
export const KEYBOARD_ACTIONS = ['space', 'delete', 'clear'] as const;
export type KeyboardAction = (typeof KEYBOARD_ACTIONS)[number];

export const FIRST_KEY_FOCUS_KEY = `${SEARCH_KEY_FOCUS_PREFIX}a`;

export const MAX_QUERY_LENGTH = 60;
export const SEARCH_DEBOUNCE_MS = 250;
export const RESULTS_PER_TYPE = 12;
export const MAX_SUGGESTIONS = 5;
export const MAX_RECENT_SEARCHES = 6;
export const RECENT_SEARCHES_STORAGE_KEY = 'seerial.search.recent';

export const RESULT_GROUP_ORDER: LibrarySearchItemType[] = [
  'movie',
  'series',
  'collection',
  'episode',
  'album',
  'artist',
  'song',
];

export const RESULT_GROUP_LABEL_KEYS: Record<LibrarySearchItemType, string> = {
  collection: 'searchGroupCollection',
  movie: 'searchGroupMovie',
  series: 'searchGroupSeries',
  album: 'searchGroupAlbum',
  artist: 'searchGroupArtist',
  episode: 'searchGroupEpisode',
  song: 'searchGroupSong',
};

export function getKeyFocusKey(key: string): string {
  return `${SEARCH_KEY_FOCUS_PREFIX}${key}`;
}

export function getResultFocusKey(item: LibrarySearchItem): string {
  return `${SEARCH_RESULT_FOCUS_PREFIX}${item.type}-${item.id}`;
}

/** Lower case and without diacritics, mirroring the server so suggestions match like results do. */
export function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
