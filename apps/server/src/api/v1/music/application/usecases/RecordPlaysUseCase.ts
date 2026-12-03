import type { PlayEventInput } from '@seerial/domain';
import type { PlayHistoryPort } from '../ports/PlayHistoryPort';

const MAX_EVENTS_PER_REQUEST = 200;
const MAX_TEXT = 300;
/** Plays older than this are not accepted (clients send queued offline plays) */
const MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

const clip = (value: unknown) => (typeof value === 'string' ? value.slice(0, MAX_TEXT) : undefined);

/** Stores the plays a client sends (batched, also the ones queued while offline) */
export class RecordPlaysUseCase {
  constructor(private history: PlayHistoryPort) {}

  execute(userId: string, events: PlayEventInput[]): Promise<number> {
    const now = Date.now();
    const valid = (Array.isArray(events) ? events : [])
      .slice(0, MAX_EVENTS_PER_REQUEST)
      .filter((event) => !!event && (!!event.songId || !!event.catalogTrackId))
      .filter((event) => Number.isFinite(event.playedAt) && event.playedAt <= now + 60_000)
      .filter((event) => now - event.playedAt < MAX_AGE_MS)
      .map((event) => ({
        songId: clip(event.songId),
        catalogTrackId: clip(event.catalogTrackId),
        playedAt: event.playedAt,
        playedMs: Number(event.playedMs) || 0,
        completed: !!event.completed,
        artists: (event.artists ?? [])
          .map(clip)
          .filter((name): name is string => !!name)
          .slice(0, 10),
        context: event.context
          ? {
              type: event.context.type,
              id: clip(event.context.id) ?? '',
              title: clip(event.context.title) ?? '',
              subtitle: clip(event.context.subtitle),
              imageSrc: clip(event.context.imageSrc ?? undefined) ?? null,
            }
          : undefined,
      }));

    return this.history.record(userId, valid);
  }
}
