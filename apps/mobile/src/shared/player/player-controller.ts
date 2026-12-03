import type { MusicTrack } from '@seerial/domain';
import { streamPathOf } from '@/shared/catalog/catalog-tracks';
import { artworkUrl } from '@/shared/images/artwork';
import { offlineFileOf } from '@/shared/offline/downloads-store';
import { kv } from '@/shared/storage/kv';
import { trackArtists } from '@/shared/utils/format';
import {
  type NativeQueueTrack,
  type RepeatMode,
  SeerialPlayer,
} from '../../../modules/seerial-player';
import { type QueueItem, usePlayerStore } from './player-store';
import { type PlayContext, useRecentlyPlayed } from './recently-played';

const QUEUE_KEY = 'seerial.player.queue';

let keyCounter = 0;
const newKey = () => `${Date.now().toString(36)}-${(keyCounter++).toString(36)}`;

function toQueueItems(tracks: MusicTrack[]): QueueItem[] {
  return tracks.map((track) => ({ ...track, key: newKey() }));
}

function toNative(item: QueueItem): NativeQueueTrack {
  return {
    key: item.key,
    id: item.id,
    title: item.title,
    artist: trackArtists(item),
    album: item.albumTitle ?? undefined,
    artworkUrl: artworkUrl(item.coverSrc, 600) ?? undefined,
    durationMs: (item.duration || 0) * 1000,
    // Downloaded songs play from the device, without the server
    localPath: offlineFileOf(item.id) ?? undefined,
    streamPath: streamPathOf(item),
  };
}

function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function persistQueue(): void {
  const { queue, index, positionMs, repeatMode } = usePlayerStore.getState();
  kv.setJson(QUEUE_KEY, queue.length > 0 ? { queue, index, positionMs, repeatMode } : null);
}

/** Sends the queue to the native engine keeping the current song playing */
async function syncQueue(queue: QueueItem[], currentKey: string): Promise<void> {
  await SeerialPlayer.updateQueue(queue.map(toNative), currentKey);
  persistQueue();
}

export const player = {
  /** Plays a list (album, playlist, songs...) starting at `startIndex` */
  async playTracks(
    tracks: MusicTrack[],
    startIndex = 0,
    options: { shuffle?: boolean; context?: PlayContext } = {},
  ) {
    if (tracks.length === 0) return;
    if (options.context) useRecentlyPlayed.getState().record(options.context);
    usePlayerStore.setState({ context: options.context ?? null, autoplayAdded: false });
    const items = toQueueItems(tracks);
    let queue = items;
    let index = Math.min(Math.max(startIndex, 0), items.length - 1);

    if (options.shuffle) {
      const first = options.shuffle && startIndex > 0 ? items[index] : undefined;
      const rest = shuffled(items.filter((item) => item !== first));
      queue = first ? [first, ...rest] : rest;
      index = 0;
    }

    usePlayerStore.setState({
      queue,
      originalQueue: options.shuffle ? items : null,
      shuffle: !!options.shuffle,
      index,
      positionMs: 0,
      durationMs: (queue[index]?.duration ?? 0) * 1000,
      stream: null,
      error: null,
      state: 'loading',
    });
    await SeerialPlayer.setQueue(queue.map(toNative), index, 0, true);
    persistQueue();
  },

  togglePlayback: () => SeerialPlayer.togglePlayback(),
  play: () => SeerialPlayer.play(),
  pause: () => SeerialPlayer.pause(),
  next: () => SeerialPlayer.skipToNext(),
  previous: () => SeerialPlayer.skipToPrevious(),

  seek(positionMs: number) {
    usePlayerStore.setState({ positionMs });
    return SeerialPlayer.seekTo(positionMs);
  },

  skipTo(index: number) {
    return SeerialPlayer.skipTo(index);
  },

  /** "Play next": right after the current song */
  async playNext(tracks: MusicTrack[]) {
    const { queue, index } = usePlayerStore.getState();
    const current = queue[index];
    if (!current) return player.playTracks(tracks);
    const next = [...queue.slice(0, index + 1), ...toQueueItems(tracks), ...queue.slice(index + 1)];
    usePlayerStore.setState({ queue: next });
    await syncQueue(next, current.key);
  },

  /** "Play last": at the end of the queue */
  async addToQueue(tracks: MusicTrack[]) {
    const { queue, index } = usePlayerStore.getState();
    const current = queue[index];
    if (!current) return player.playTracks(tracks);
    const next = [...queue, ...toQueueItems(tracks)];
    usePlayerStore.setState({ queue: next });
    await syncQueue(next, current.key);
  },

  async removeFromQueue(key: string) {
    const { queue, index } = usePlayerStore.getState();
    const current = queue[index];
    if (!current || current.key === key) return;
    const next = queue.filter((item) => item.key !== key);
    usePlayerStore.setState({
      queue: next,
      index: next.findIndex((item) => item.key === current.key),
    });
    await syncQueue(next, current.key);
  },

  async toggleShuffle() {
    const { queue, index, shuffle, originalQueue } = usePlayerStore.getState();
    const current = queue[index];
    if (!current) return;

    if (shuffle) {
      // Back to the original order, still on the current song
      const restored = originalQueue ?? queue;
      usePlayerStore.setState({
        shuffle: false,
        originalQueue: null,
        queue: restored,
        index: restored.findIndex((item) => item.key === current.key),
      });
      await syncQueue(restored, current.key);
      return;
    }

    // Like Apple Music: the played songs stay, the upcoming ones are shuffled
    const upcoming = shuffled(queue.slice(index + 1));
    const next = [...queue.slice(0, index + 1), ...upcoming];
    usePlayerStore.setState({ shuffle: true, originalQueue: queue, queue: next });
    await syncQueue(next, current.key);
  },

  async cycleRepeatMode() {
    const order: RepeatMode[] = ['off', 'all', 'one'];
    const { repeatMode } = usePlayerStore.getState();
    const next = order[(order.indexOf(repeatMode) + 1) % order.length];
    usePlayerStore.setState({ repeatMode: next });
    await SeerialPlayer.setRepeatMode(next);
    persistQueue();
  },

  /** Restores the last queue (paused) when the app starts */
  async restore() {
    const saved = kv.getJson<{
      queue: QueueItem[];
      index: number;
      positionMs: number;
      repeatMode: RepeatMode;
    } | null>(QUEUE_KEY, null);
    if (!saved || saved.queue.length === 0) return;

    const index = Math.min(Math.max(saved.index, 0), saved.queue.length - 1);
    usePlayerStore.setState({
      queue: saved.queue,
      index,
      positionMs: saved.positionMs,
      durationMs: (saved.queue[index]?.duration ?? 0) * 1000,
      repeatMode: saved.repeatMode ?? 'off',
      state: 'paused',
    });
    await SeerialPlayer.setRepeatMode(saved.repeatMode ?? 'off');
    await SeerialPlayer.setQueue(saved.queue.map(toNative), index, saved.positionMs, false);
  },

  persist: persistQueue,

  /** Songs added by autoplay when the queue is about to end */
  async appendAutoplay(tracks: MusicTrack[]) {
    usePlayerStore.setState({ autoplayAdded: true });
    if (tracks.length > 0) await player.addToQueue(tracks);
  },

  /** Sends the queue again (e.g. after downloading songs, so they play from the device) */
  async refreshQueue() {
    const { queue, index } = usePlayerStore.getState();
    const current = queue[index];
    if (current) await syncQueue(queue, current.key);
  },
};
