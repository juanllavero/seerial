import type { ExtrasOwner, LiveVersion } from '@seerial/domain';
import { create } from 'zustand';

/** The live versions of a song that are playing one after the other, and the one in the player */
interface LiveQueueState {
  versions: LiveVersion[];
  index: number;
  owner: ExtrasOwner;
  ownerTitle?: string;
  start: (queue: Omit<LiveQueueState, 'start' | 'goTo'>) => void;
  goTo: (index: number) => void;
}

export const useLiveQueueStore = create<LiveQueueState>((set) => ({
  versions: [],
  index: 0,
  owner: {},
  start: (queue) => set(queue),
  goTo: (index) => set({ index }),
}));
