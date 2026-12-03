import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useSearchLibrary } from '@seerial/api';
import { type LibrarySearchItem, LibraryTypes } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { keepPreviousData } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useNavigationType } from 'react-router';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import SearchInputPanel from './components/search-input-panel';
import SearchResults, { type SearchResultGroup } from './components/search-results';
import {
  FIRST_KEY_FOCUS_KEY,
  foldText,
  getResultFocusKey,
  type KeyboardAction,
  MAX_QUERY_LENGTH,
  MAX_SUGGESTIONS,
  RESULT_GROUP_ORDER,
  RESULTS_PER_TYPE,
  SEARCH_DEBOUNCE_MS,
  SEARCH_FOCUS_PREFIX,
  SEARCH_RESULT_FOCUS_PREFIX,
  SEARCH_SIDE_FOCUS_PREFIX,
} from './constants';
import { useRecentSearches } from './hooks/use-recent-searches';
import { useSearchTyping } from './hooks/use-search-typing';

const EMPTY_RESULTS: LibrarySearchItem[] = [];

/**
 * Survives the page unmount so going back from a details page restores the query and the result
 * that was opened, instead of forcing the user to type everything again with the remote.
 */
const lastSearch = { query: '', resultFocusKey: undefined as string | undefined };

function appendToQuery(previous: string, text: string): string {
  // No leading or double spaces: they never change the results
  if (text === ' ' && (previous.length === 0 || previous.endsWith(' '))) return previous;
  return `${previous}${text}`.slice(0, MAX_QUERY_LENGTH);
}

function getSuggestions(query: string, results: LibrarySearchItem[]): string[] {
  const folded = foldText(query);
  if (!folded) return [];

  const seen = new Set<string>([folded]);
  const ranked: { title: string; rank: number }[] = [];

  for (const { title } of results) {
    const foldedTitle = foldText(title);
    if (!foldedTitle || seen.has(foldedTitle)) continue;
    seen.add(foldedTitle);

    let rank = 2;
    if (foldedTitle.startsWith(folded)) rank = 0;
    else if (foldedTitle.includes(` ${folded}`)) rank = 1;
    ranked.push({ title: title.trim(), rank });
  }

  return ranked
    .sort((a, b) => a.rank - b.rank || a.title.length - b.title.length)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ title }) => title);
}

function Search() {
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const { recentSearches, addRecentSearch } = useRecentSearches();

  // Coming back (history POP) restores the previous search; opening the page starts a new one
  const isRestoring = navigationType === 'POP' && lastSearch.query.length > 0;
  const [query, setQuery] = useState(() => (isRestoring ? lastSearch.query : ''));
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [focusedResultKey, setFocusedResultKey] = useState<string | undefined>(undefined);
  const lastLeftPanelFocusKeyRef = useRef(FIRST_KEY_FOCUS_KEY);
  const pendingFocusRef = useRef<string | 'first-result' | undefined>(
    isRestoring ? lastSearch.resultFocusKey : undefined,
  );

  useEffect(() => {
    lastSearch.query = query;
    if (query === debouncedQuery) return;

    const timer = window.setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query, debouncedQuery]);

  const trimmedQuery = debouncedQuery.trim();
  const isDebouncing = query.trim() !== trimmedQuery;

  const { data, isFetching, isError, isPlaceholderData } = useSearchLibrary<LibrarySearchItem[]>(
    trimmedQuery,
    {
      enabled: serverUrl !== '',
      params: { limit: RESULTS_PER_TYPE },
      staleTime: 60_000,
      placeholderData: keepPreviousData,
    },
  );

  const results = trimmedQuery && data ? data : EMPTY_RESULTS;

  const groups = useMemo<SearchResultGroup[]>(
    () =>
      RESULT_GROUP_ORDER.flatMap((type) => {
        const items = results.filter((result) => result.type === type);
        return items.length ? [{ type, items }] : [];
      }),
    [results],
  );

  const firstResultFocusKey = groups[0]?.items[0]
    ? getResultFocusKey(groups[0].items[0])
    : undefined;
  const resultsAreCurrent = !!trimmedQuery && !isDebouncing && !isPlaceholderData && !isFetching;

  const suggestions = useMemo(
    () => (query.trim() ? getSuggestions(query, results) : []),
    [query, results],
  );
  const showRecent = !query.trim();
  const sideItems = showRecent ? recentSearches : suggestions;

  const sideItemsCountRef = useRef(sideItems.length);
  sideItemsCountRef.current = sideItems.length;

  const focusKeyboard = useCallback(() => {
    const last = lastLeftPanelFocusKeyRef.current;
    const isMissingSideItem =
      last.startsWith(SEARCH_SIDE_FOCUS_PREFIX) &&
      Number(last.slice(SEARCH_SIDE_FOCUS_PREFIX.length)) >= sideItemsCountRef.current;

    setFocus(isMissingSideItem ? FIRST_KEY_FOCUS_KEY : last);
  }, []);

  const focusResults = useCallback(() => {
    if (!firstResultFocusKey) return false;
    setFocus(firstResultFocusKey);
    return true;
  }, [firstResultFocusKey]);

  // Keep the focus on a key that still exists when the side list changes under it
  const ensureFocusSurvives = useCallback(() => {
    const current = getCurrentFocusKey() ?? '';
    if (
      current.startsWith(SEARCH_SIDE_FOCUS_PREFIX) ||
      current.startsWith(SEARCH_RESULT_FOCUS_PREFIX)
    ) {
      lastLeftPanelFocusKeyRef.current = FIRST_KEY_FOCUS_KEY;
      setFocus(FIRST_KEY_FOCUS_KEY);
    }
  }, []);

  const typeText = useCallback(
    (text: string) => {
      ensureFocusSurvives();
      setQuery((previous) => appendToQuery(previous, text));
    },
    [ensureFocusSurvives],
  );

  const deleteCharacter = useCallback(() => {
    setQuery((previous) => previous.slice(0, -1));
  }, []);

  const handleAction = useCallback((action: KeyboardAction) => {
    if (action === 'space') {
      setQuery((previous) => appendToQuery(previous, ' '));
      return;
    }

    if (action === 'delete') {
      setQuery((previous) => previous.slice(0, -1));
      return;
    }

    setQuery('');
    setDebouncedQuery('');
  }, []);

  // Choosing a suggestion or a recent search searches it right away and jumps to the results
  const handleSideItemPress = useCallback((value: string) => {
    lastLeftPanelFocusKeyRef.current = FIRST_KEY_FOCUS_KEY;
    setFocus(FIRST_KEY_FOCUS_KEY);
    setQuery(value);
    setDebouncedQuery(value);
    pendingFocusRef.current = 'first-result';
  }, []);

  const handleSubmit = useCallback(() => {
    if (!focusResults()) {
      // Results still loading: focus them as soon as they arrive
      pendingFocusRef.current = 'first-result';
    }
  }, [focusResults]);

  useSearchTyping({
    hasQuery: query.length > 0,
    onType: typeText,
    onDelete: deleteCharacter,
    onSubmit: handleSubmit,
  });

  const handleLeftPanelFocus = useCallback((focusKey: string) => {
    lastLeftPanelFocusKeyRef.current = focusKey;
  }, []);

  const handleResultFocus = useCallback((focusKey: string) => {
    setFocusedResultKey(focusKey);
    lastSearch.resultFocusKey = focusKey;
  }, []);

  const handleResultPress = useCallback(
    (item: LibrarySearchItem) => {
      const { detailsType, detailsId } = item.navigation;
      if (!detailsId) return;

      addRecentSearch(query);
      lastSearch.query = query;
      lastSearch.resultFocusKey = getResultFocusKey(item);

      const { navigation } = item;
      // Same state the library grid gives to the details pages
      const state = {
        cachedDetails: navigation.details,
        collectionId: navigation.collectionId,
        libraryType: item.libraryType,
        numberOfItems: navigation.numberOfItems,
        currentSeasonNumber: navigation.currentSeasonNumber,
        collageImages: navigation.collageImages,
        focusEpisodeId: item.type === 'episode' ? navigation.focusItemId : undefined,
        focusSongId: item.type === 'song' ? navigation.focusItemId : undefined,
      };

      if (detailsType === 'collection') {
        navigate(`/details/collection/${detailsId}/${item.libraryType ?? LibraryTypes.MOVIES}`, {
          state,
        });
        return;
      }

      navigate(`/details/${detailsType}/${detailsId}`, { state });
    },
    [addRecentSearch, navigate, query],
  );

  // Initial focus: the keyboard, or the result that was open when coming back
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setFocus(FIRST_KEY_FOCUS_KEY));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Apply a pending focus once the results it depends on are on screen
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending || !resultsAreCurrent) return;

    pendingFocusRef.current = undefined;
    const target =
      pending === 'first-result'
        ? firstResultFocusKey
        : results.some((item) => getResultFocusKey(item) === pending)
          ? pending
          : undefined;

    if (target) {
      const frame = window.requestAnimationFrame(() => setFocus(target));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [resultsAreCurrent, firstResultFocusKey, results]);

  // If the focused result disappears (new query), fall back to the keyboard
  useEffect(() => {
    const current = getCurrentFocusKey() ?? '';
    if (!current.startsWith(SEARCH_RESULT_FOCUS_PREFIX)) return;
    if (!results.some((item) => getResultFocusKey(item) === current)) focusKeyboard();
  }, [results, focusKeyboard]);

  // The suggestion list shrinks while results arrive: never leave the focus on a removed item
  useEffect(() => {
    const current = getCurrentFocusKey() ?? '';
    if (!current.startsWith(SEARCH_SIDE_FOCUS_PREFIX)) return;

    const index = Number(current.slice(SEARCH_SIDE_FOCUS_PREFIX.length));
    if (index < sideItems.length) return;

    const fallback =
      sideItems.length > 0
        ? `${SEARCH_SIDE_FOCUS_PREFIX}${sideItems.length - 1}`
        : FIRST_KEY_FOCUS_KEY;
    lastLeftPanelFocusKeyRef.current = fallback;
    setFocus(fallback);
  }, [sideItems]);

  // Back: results → keyboard → top bar → home
  useKeyboardBack({
    navigateOnBack: false,
    preAction: () => {
      const current = getCurrentFocusKey() ?? '';

      if (current.startsWith(SEARCH_RESULT_FOCUS_PREFIX)) {
        focusKeyboard();
        return;
      }

      if (current.startsWith(SEARCH_FOCUS_PREFIX)) {
        setFocus(NavigationFocusKeys.topBar.container);
        return;
      }

      navigate('/home');
    },
  });

  // `relative z-[1]`: the layout's GradientBackground is `absolute z-0`. Without a stacking
  // context of its own, the in-flow content of the page is painted under it as soon as a details
  // page leaves a background image behind (the keyboard "disappeared" when coming back)
  return (
    <div className="relative z-[1] flex h-full w-full gap-[3dvh]">
      <SearchInputPanel
        query={query}
        sideItems={sideItems}
        sideItemsAreRecent={showRecent}
        onCharacter={typeText}
        onAction={handleAction}
        onSideItemPress={handleSideItemPress}
        onLeftPanelFocus={handleLeftPanelFocus}
        focusResults={focusResults}
      />
      <SearchResults
        query={query}
        groups={groups}
        isSearching={!!query.trim() && (isDebouncing || isFetching)}
        isError={isError}
        focusedResultKey={focusedResultKey}
        onResultFocus={handleResultFocus}
        onResultPress={handleResultPress}
        onLeaveResults={focusKeyboard}
      />
    </div>
  );
}

export default Search;
