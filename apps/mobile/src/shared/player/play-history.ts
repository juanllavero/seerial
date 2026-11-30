import { musicLibraryApi, musicLibraryKeys, seerialQueryClient } from '@seerial/api';
import type { PlayContext, PlayEventInput } from '@seerial/domain';
import { kv } from '@/shared/storage/kv';
import { trackArtists } from '@/shared/utils/format';
import type { QueueItem } from './player-store';

const PENDING_KEY = 'seerial.pendingPlays';
const MAX_PENDING = 500;
/** A play counts after 30 seconds, or half of a short song */
const MIN_PLAYED_MS = 30_000;

interface CurrentPlay {
  item: QueueItem;
  context: PlayContext | null;
  startedAt: number;
  playedMs: number;
}

let current: CurrentPlay | null = null;
let flushing = false;

/** Context to show in "Recently played" when the queue was not started from a page */
function fallbackContext(item: QueueItem): PlayContext | null {
  if (item.source === 'catalog') {
    return item.catalogAlbumId
      ? {
          type: 'catalog-album',
          id: item.catalogAlbumId,
          title: item.albumTitle ?? item.title,
          subtitle: trackArtists(item),
          imageSrc: item.coverSrc,
        }
      : null;
  }
  return item.albumId
    ? {
        type: 'album',
        id: item.albumId,
        title: item.albumTitle ?? item.title,
        subtitle: trackArtists(item),
        imageSrc: item.coverSrc,
      }
    : null;
}

function finishCurrent(): void {
  if (!current) return;
  const { item, startedAt, playedMs, context } = current;
  current = null;

  const durationMs = (item.duration || 0) * 1000;
  if (playedMs < MIN_PLAYED_MS && !(durationMs > 0 && playedMs >= durationMs / 2)) return;

  const event: PlayEventInput = {
    ...(item.source === 'catalog' ? { catalogTrackId: item.catalogId } : { songId: item.id }),
    playedAt: startedAt,
    playedMs: Math.round(playedMs),
    completed: durationMs > 0 && playedMs >= durationMs * 0.9,
    artists:
      item.artists.length > 0 ? item.artists : item.albumArtists.map((artist) => artist.name),
    context: context ?? fallbackContext(item) ?? undefined,
  };
  const pending = kv.getJson<PlayEventInput[]>(PENDING_KEY, []);
  kv.setJson(PENDING_KEY, [...pending, event].slice(-MAX_PENDING));
  void flushPlays();
}

export const playHistory = {
  /** A new song started: the previous one is counted (if it was listened to long enough) */
  trackStarted(item: QueueItem | null, context: PlayContext | null): void {
    if (current?.item.key === item?.key) return;
    finishCurrent();
    if (item) current = { item, context, startedAt: Date.now(), playedMs: 0 };
  },

  progress(positionMs: number): void {
    if (current) current.playedMs = Math.max(current.playedMs, positionMs);
  },
};

/** Sends the plays stored on the device (also the ones made without connection) */
export async function flushPlays(): Promise<void> {
  if (flushing) return;
  const pending = kv.getJson<PlayEventInput[]>(PENDING_KEY, []);
  if (pending.length === 0) return;
  flushing = true;
  try {
    await musicLibraryApi.recordPlays(pending);
    // Plays recorded meanwhile stay for the next time
    const now = kv.getJson<PlayEventInput[]>(PENDING_KEY, []);
    kv.setJson(PENDING_KEY, now.slice(pending.length));
    void seerialQueryClient.invalidateQueries({ queryKey: musicLibraryKeys.recentlyPlayed() });
  } catch {
    // Offline: they are sent later
  } finally {
    flushing = false;
  }
}
