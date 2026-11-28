import { useLocalStorage } from '@seerial/hooks';
import { useCallback } from 'react';
import { foldText, MAX_RECENT_SEARCHES, RECENT_SEARCHES_STORAGE_KEY } from '../constants';

const EMPTY: string[] = [];

/** Last searches that led to opening a result, newest first. */
export function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useLocalStorage<string[]>(
    RECENT_SEARCHES_STORAGE_KEY,
    EMPTY,
  );

  const addRecentSearch = useCallback(
    (query: string) => {
      const value = query.trim();
      if (value.length < 2) return;

      const folded = foldText(value);
      setRecentSearches((previous) =>
        [value, ...previous.filter((item) => foldText(item) !== folded)].slice(
          0,
          MAX_RECENT_SEARCHES,
        ),
      );
    },
    [setRecentSearches],
  );

  return { recentSearches, addRecentSearch };
}
