import type { RecentlyPlayedItem } from '@seerial/domain';
import type { PlayHistoryPort } from '../ports/PlayHistoryPort';

const MAX_ITEMS = 50;

/** Albums, playlists and artists the user played from, newest first */
export class GetRecentlyPlayedUseCase {
  constructor(private history: PlayHistoryPort) {}

  execute(userId: string, limit?: number): Promise<RecentlyPlayedItem[]> {
    return this.history.getRecentlyPlayed(userId, Math.min(Math.max(limit ?? 20, 1), MAX_ITEMS));
  }
}
