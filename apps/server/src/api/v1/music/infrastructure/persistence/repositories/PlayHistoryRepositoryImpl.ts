import type { PlayContext, PlayEventInput, RecentlyPlayedItem } from '@seerial/domain';
import { MoreThan } from 'typeorm';
import type { PlayHistoryPort } from '../../../application/ports/PlayHistoryPort';
import { PlayEventModel } from '../models/PlayEventModel';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Enough rows to build the "Recently played" row without reading the whole history */
const RECENT_SCAN_LIMIT = 400;

function isPlayContext(value: unknown): value is PlayContext {
  if (!value || typeof value !== 'object') return false;
  const context = value as Record<string, unknown>;
  return (
    typeof context.type === 'string' &&
    typeof context.id === 'string' &&
    typeof context.title === 'string'
  );
}

export class PlayHistoryRepositoryImpl implements PlayHistoryPort {
  async record(
    userId: string,
    events: (PlayEventInput & { artists: string[] })[],
  ): Promise<number> {
    if (events.length === 0) return 0;

    const rows = events.map((event) =>
      PlayEventModel.create({
        userId,
        songId: event.songId ?? null,
        catalogTrackId: event.catalogTrackId ?? null,
        playedAt: Math.round(event.playedAt),
        playedMs: Math.max(0, Math.round(event.playedMs)),
        completed: !!event.completed,
        contextType: event.context?.type ?? null,
        contextId: event.context?.id ?? null,
        context: event.context ? { ...event.context } : null,
        artists: event.artists,
      }),
    );
    await PlayEventModel.save(rows, { chunk: 100 });
    return rows.length;
  }

  async getRecentlyPlayed(userId: string, limit: number): Promise<RecentlyPlayedItem[]> {
    const events = await PlayEventModel.find({
      where: { userId },
      order: { playedAt: 'DESC' },
      take: RECENT_SCAN_LIMIT,
    });

    const seen = new Set<string>();
    const items: RecentlyPlayedItem[] = [];
    for (const event of events) {
      if (!isPlayContext(event.context)) continue;
      const key = `${event.context.type}:${event.context.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ ...event.context, playedAt: event.playedAt });
      if (items.length >= limit) break;
    }
    return items;
  }

  async getTopArtists(userId: string, days: number, limit: number): Promise<string[]> {
    const events = await PlayEventModel.find({
      where: { userId, playedAt: MoreThan(Date.now() - days * DAY_MS) },
      select: { artists: true },
    });

    const counts = new Map<string, { name: string; plays: number }>();
    for (const event of events) {
      for (const name of event.artists ?? []) {
        const key = name.trim().toLowerCase();
        if (!key) continue;
        const entry = counts.get(key) ?? { name: name.trim(), plays: 0 };
        entry.plays += 1;
        counts.set(key, entry);
      }
    }
    return [...counts.values()]
      .sort((a, b) => b.plays - a.plays)
      .slice(0, limit)
      .map((entry) => entry.name);
  }

  async getTopSongIds(userId: string, days: number, limit: number): Promise<string[]> {
    const rows = await PlayEventModel.createQueryBuilder('play')
      .select('play.songId', 'songId')
      .addSelect('COUNT(play.id)', 'plays')
      .addSelect('MAX(play.playedAt)', 'lastPlayed')
      .where('play.userId = :userId', { userId })
      .andWhere('play.songId IS NOT NULL')
      .andWhere('play.playedAt > :since', { since: Date.now() - days * DAY_MS })
      .groupBy('play.songId')
      .orderBy('plays', 'DESC')
      .addOrderBy('lastPlayed', 'DESC')
      .limit(limit)
      .getRawMany<{ songId: string }>();
    return rows.map((row) => row.songId);
  }

  async clear(userId: string): Promise<void> {
    await PlayEventModel.delete({ userId });
  }
}
