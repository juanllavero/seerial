import type { Draft } from './draft';
import type { SyncPlayer } from './use-sync-player';

export type Screen =
  | { name: 'overview' }
  | { name: 'create' }
  | { name: 'text'; split?: boolean }
  | { name: 'pronunciation' }
  | { name: 'translation'; language: string }
  | { name: 'newTranslation' }
  | { name: 'sync'; level: 'line' | 'syllable' }
  | { name: 'review' };

export interface ScreenProps {
  draft: Draft;
  /** Changes the draft. `original` marks the original lyrics (or their pronunciation) as changed. */
  update: (change: (draft: Draft) => Draft, options?: { original?: boolean }) => void;
  go: (screen: Screen) => void;
  back: () => void;
  player: SyncPlayer;
  songTitle: string;
  notify: (message: string) => void;
}
