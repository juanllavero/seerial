import type { MusicTrack, PlayContext } from '@seerial/domain';
import { create } from 'zustand';
import type { PlaybackState, RepeatMode, StreamInfo } from '../../../modules/seerial-player';

/** A track of the queue. `key` is unique in the queue: the same song can be queued twice. */
export interface QueueItem extends MusicTrack {
  key: string;
}

export interface PlayerState {
  queue: QueueItem[];
  /** Queue in its original order, to restore it when shuffle is turned off */
  originalQueue: QueueItem[] | null;
  index: number;
  state: PlaybackState;
  positionMs: number;
  durationMs: number;
  stream: StreamInfo | null;
  repeatMode: RepeatMode;
  shuffle: boolean;
  error: string | null;
  /** What the queue was started from (album, playlist...), for the play history */
  context: PlayContext | null;
  /** Autoplay already added songs to this queue */
  autoplayAdded: boolean;
}

export const usePlayerStore = create<PlayerState>(() => ({
  queue: [],
  originalQueue: null,
  index: -1,
  state: 'idle',
  positionMs: 0,
  durationMs: 0,
  stream: null,
  repeatMode: 'off',
  shuffle: false,
  error: null,
  context: null,
  autoplayAdded: false,
}));

export const selectCurrentTrack = (state: PlayerState): QueueItem | null =>
  state.index >= 0 ? (state.queue[state.index] ?? null) : null;

export const selectIsPlaying = (state: PlayerState): boolean =>
  state.state === 'playing' || state.state === 'buffering' || state.state === 'loading';
