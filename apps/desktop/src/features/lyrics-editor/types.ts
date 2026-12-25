import type { SyncSlot, SyncTarget } from '@seerial/domain';
import type { RefObject } from 'react';
import type { Draft } from './draft';
import type { SyncPlayer } from './use-sync-player';

export type Screen =
  | { name: 'create' }
  | { name: 'studio' }
  | { name: 'pronunciation' }
  | { name: 'translation'; language: string }
  | { name: 'newTranslation' };

/** Where a change was made from, to go back there when it is undone */
export interface DraftView extends SyncSlot {
  target: SyncTarget;
  /** A silence was marked right before the slot */
  silence: boolean;
}

/**
 * Changes the draft; a change that returns the same draft does nothing. Consecutive changes with
 * the same `merge` are a single step of the history.
 */
export type UpdateDraft = (
  change: (draft: Draft) => Draft,
  options?: { view?: DraftView; merge?: string },
) => void;

export interface ScreenProps {
  draft: Draft;
  /** The draft as it is right now, for keys that come faster than the screen is drawn */
  draftRef: RefObject<Draft>;
  update: UpdateDraft;
  go: (screen: Screen) => void;
  player: SyncPlayer;
  notify: (message: string) => void;
}
