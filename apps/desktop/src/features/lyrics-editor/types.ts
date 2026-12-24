import type { Draft } from './draft';
import type { SyncPlayer } from './use-sync-player';

/** What a sync pass times: lines, the syllables of each line, or the background voices */
export type SyncLevel = 'line' | 'syllable' | 'background';

export type Screen =
  | { name: 'overview' }
  | { name: 'create' }
  | { name: 'text'; split?: boolean }
  | { name: 'pronunciation' }
  | { name: 'translation'; language: string }
  | { name: 'newTranslation' }
  | { name: 'sync'; level: SyncLevel }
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
  /** While a sync pass runs, the number keys must not take the screen away */
  lockNavigation: (locked: boolean) => void;
  /** Writes the changes to the server; true when it worked */
  save: () => Promise<boolean>;
}
