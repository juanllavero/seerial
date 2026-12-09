import type { ContinueWatchingVideoDTO } from '@seerial/domain';
import { create } from 'zustand';

/**
 * The card of "continue watching" that is focused. It is a store, and not state of the scene, so
 * that moving the focus from card to card only renders what shows the card (the image, the info
 * and the list) and not the whole scene with the data of the details.
 */
export const useHomeSelection = create<{ element: ContinueWatchingVideoDTO | null }>()(() => ({
  element: null,
}));

export function setHomeSelection(element: ContinueWatchingVideoDTO | null): void {
  if (useHomeSelection.getState().element !== element) {
    useHomeSelection.setState({ element });
  }
}
