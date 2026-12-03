import type { PlayContext } from '@seerial/domain';
import { create } from 'zustand';
import { kv } from '@/shared/storage/kv';

const RECENT_KEY = 'seerial.recentlyPlayed';
const MAX_ITEMS = 20;

export type { PlayContext };

interface RecentlyPlayedState {
  items: PlayContext[];
  record: (context: PlayContext) => void;
}

/**
 * Recently played contexts kept on the device. The server history (`/music/recently-played`) is
 * the main source; this one covers the moments without connection.
 */
export const useRecentlyPlayed = create<RecentlyPlayedState>((set, get) => ({
  items: kv.getJson<PlayContext[]>(RECENT_KEY, []),
  record: (context) => {
    const items = [
      context,
      ...get().items.filter((item) => !(item.type === context.type && item.id === context.id)),
    ].slice(0, MAX_ITEMS);
    kv.setJson(RECENT_KEY, items);
    set({ items });
  },
}));
