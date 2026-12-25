import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useGetContinueWatching } from '@seerial/api';
import type { ContinueWatchingVideoDTO } from '@seerial/domain';
import { useDataStore, useServerStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { setHomeSelection, useHomeSelection } from './home-selection';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { warmUpLibraries } from '@/shared/prefetch/prefetch';

/**
 * Element the user navigated from: coming back from a details page, focus it again. Read when it
 * is needed, not subscribed to: it changes with every card that is focused.
 */
const getLastFocusedElementId = () => useDataStore.getState().lastFocusedElementId;

/**
 * What the home of the scene shows and does: the list of "continue watching", the card that is
 * selected, the focus and the dialog to leave the app. `active` is false while the scene is
 * showing the details: the list is still known, but nothing here moves the focus or reacts to keys.
 */
export function useHomeModel(active: boolean) {
  const currentUser = useServerStore((state) => state.currentUser);
  const selectedServer = useServerStore((state) => state.selectedServer);
  const serverUrl = selectedServer?.url ?? '';
  const [isExitDialogOpen, setIsExitDialogOpen] = useState(false);
  // Read when the focus is about to move: coming back, the list is refreshed and the movement of the
  // scene ends after the input is back, and neither may take the focus from an open dialog
  const isExitDialogOpenRef = useRef(false);
  isExitDialogOpenRef.current = isExitDialogOpen;

  useKeyboardBack({
    enabled: active,
    preAction: () => setIsExitDialogOpen(true),
    navigateOnBack: false,
  });

  const { data: continueWatching, isLoading } = useGetContinueWatching<ContinueWatchingVideoDTO[]>({
    // The server knows the user from the session token
    enabled: !!selectedServer && !!serverUrl && !!currentUser?.id,
    // Cached per user so another profile never sees this list
    queryKey: ['continueWatching', 'getVideos', currentUser?.id],
  });
  // With the list already in memory the selected card is there from the first frame: coming back
  // from the details its image and info must not start from nothing
  useState(() => {
    setHomeSelection(
      continueWatching?.find((e) => e.id === getLastFocusedElementId()) ??
        continueWatching?.[0] ??
        null,
    );
  });

  const continueWatchingRef = useRef(continueWatching);
  continueWatchingRef.current = continueWatching;

  // Once the home is on screen, get the libraries ready
  useEffect(() => {
    if (!serverUrl || !currentUser?.id) return;
    let cancelled = false;
    const timer = window.setTimeout(() => void warmUpLibraries(() => cancelled), 1500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [serverUrl, currentUser?.id]);

  /**
   * Focuses the card the user opened (or the first one), or the home itself when there is none.
   * Does nothing while the dialog to leave the app is open: the focus belongs to it.
   */
  const focusSelectedCard = useCallback(() => {
    if (isExitDialogOpenRef.current) return;
    const items = continueWatchingRef.current;
    const focusId = items?.some((e) => e.id === getLastFocusedElementId())
      ? (getLastFocusedElementId() as string)
      : items?.[0]?.id;
    setFocus(focusId ?? 'home');
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the list is refreshed: focus again
  useEffect(() => {
    if (!active) return;
    const frameId = window.requestAnimationFrame(focusSelectedCard);
    return () => window.cancelAnimationFrame(frameId);
    // The list changing (it was refreshed) moves the focus as it always did
  }, [active, continueWatching, focusSelectedCard]);

  useEffect(() => {
    setHomeSelection(
      continueWatching?.find((e) => e.id === getLastFocusedElementId()) ??
        continueWatching?.[0] ??
        null,
    );
  }, [continueWatching]);

  const cancelExit = () => {
    setIsExitDialogOpen(false);
    setFocus(useHomeSelection.getState().element?.id ?? 'home');
  };

  const confirmExit = async () => {
    await invoke('exit_app');
  };

  return {
    continueWatching,
    isLoading,
    isExitDialogOpen,
    cancelExit,
    confirmExit,
    focusSelectedCard,
  };
}
