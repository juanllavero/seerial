import type { PlayEventInput, RecentlyPlayedItem } from '@seerial/domain';

export interface PlayHistoryPort {
  record(userId: string, events: (PlayEventInput & { artists: string[] })[]): Promise<number>;
  getRecentlyPlayed(userId: string, limit: number): Promise<RecentlyPlayedItem[]>;
  /** Most played artist names in the last `days` days */
  getTopArtists(userId: string, days: number, limit: number): Promise<string[]>;
  /** Library songs played the most, newest plays first among ties */
  getTopSongIds(userId: string, days: number, limit: number): Promise<string[]>;
  clear(userId: string): Promise<void>;
}
