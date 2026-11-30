import { API, api, musicLibraryApi } from '@seerial/api';
import type { LyricsLine, MusicTrack } from '@seerial/domain';
import { Directory, File, Paths } from 'expo-file-system';
import { artworkUrl } from '@/shared/images/artwork';
import { apiBaseUrl, useSessionStore } from '@/shared/session/session-store';
import { prefersAtmos, useSettingsStore } from '@/shared/settings/settings-store';
import { useDownloadsStore } from './downloads-store';
import { collectionKey, type OfflineCollection, offlineDb } from './offline-db';

const MAX_PARALLEL_DOWNLOADS = 2;
const PROGRESS_THROTTLE_MS = 400;

let running = 0;
let onUnmeteredNetwork = true;

/** Wi-Fi (or cable) or not, for the "download only on Wi-Fi" setting */
export function setDownloadConnection(unmetered: boolean): void {
  onUnmeteredNetwork = unmetered;
}

function folder(name: 'audio' | 'covers'): Directory {
  const directory = new Directory(Paths.document, 'seerial', name);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  return directory;
}

/** Short stable hash for file names (FNV-1a) */
function hash(value: string): string {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return (result >>> 0).toString(16);
}

function deleteFile(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone
  }
}

function authHeaders(): Record<string, string> {
  const token = useSessionStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Keeps a copy of a cover on the device, so it shows without the server */
async function cacheCover(src: string | null | undefined): Promise<void> {
  if (!src || useDownloadsStore.getState().covers[src]) return;
  const url = artworkUrl(src, 600);
  if (!url) return;
  const file = new File(folder('covers'), `${hash(src)}.jpg`);
  try {
    if (!file.exists) {
      await File.createDownloadTask(url, file, {
        headers: /^https?:\/\//i.test(src) ? {} : authHeaders(),
        sessionType: 'foreground',
      }).downloadAsync();
    }
    useDownloadsStore.getState().setCover(src, file.uri);
  } catch {
    // The song still plays without its cover
  }
}

async function cacheLyrics(songId: string): Promise<void> {
  try {
    const lyrics = await api.get<LyricsLine[]>(API.songs.lyrics(songId));
    if (lyrics?.length) offlineDb.saveLyrics(songId, lyrics);
  } catch {
    // Not every song has lyrics
  }
}

async function downloadOne(id: string): Promise<void> {
  const store = useDownloadsStore.getState();
  const entry = store.tracks[id];
  if (!entry) return;
  store.patchTrack(id, { state: 'downloading', progress: 0, error: null });

  try {
    const descriptor = await musicLibraryApi.getSongDownload(id, {
      variant: 'auto',
      profile: 'ios',
      preferAtmos: prefersAtmos(useSettingsStore.getState().atmosMode),
    });
    const url = `${apiBaseUrl(useSessionStore.getState().server)}${descriptor.url}`;
    const file = new File(folder('audio'), `${id}.${descriptor.container || 'm4a'}`);
    if (file.exists) file.delete();

    let lastUpdate = 0;
    const task = File.createDownloadTask(url, file, {
      // Keeps downloading while the app is in the background
      sessionType: 'background',
      onProgress: ({ bytesWritten, totalBytes }) => {
        const now = Date.now();
        if (totalBytes <= 0 || now - lastUpdate < PROGRESS_THROTTLE_MS) return;
        lastUpdate = now;
        useDownloadsStore.getState().patchTrack(id, { progress: bytesWritten / totalBytes }, false);
      },
    });
    const downloaded = await task.downloadAsync();
    if (!downloaded) throw new Error('Download paused');

    // It may have been removed while downloading
    if (!useDownloadsStore.getState().tracks[id]) {
      deleteFile(file.uri);
      return;
    }

    await Promise.all([cacheCover(entry.track.coverSrc), cacheLyrics(id)]);
    useDownloadsStore.getState().patchTrack(id, {
      state: 'done',
      progress: 1,
      fileUri: file.uri,
      size: file.size ?? 0,
      isAtmos: descriptor.isAtmos,
      downloadedAt: Date.now(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    useDownloadsStore.getState().patchTrack(id, { state: 'failed', error: message });
  }
}

/** Starts queued downloads, a few at a time */
export function pumpDownloads(): void {
  if (useSettingsStore.getState().downloadOnWifiOnly && !onUnmeteredNetwork) return;
  const { tracks } = useDownloadsStore.getState();
  const queued = Object.values(tracks)
    .filter((entry) => entry.state === 'queued')
    .sort((a, b) => a.downloadedAt - b.downloadedAt);

  while (running < MAX_PARALLEL_DOWNLOADS && queued.length > 0) {
    const next = queued.shift();
    if (!next) break;
    running++;
    // Marked right away, so the next pump does not pick it again
    useDownloadsStore.getState().patchTrack(next.track.id, { state: 'downloading' }, false);
    void downloadOne(next.track.id).finally(() => {
      running--;
      pumpDownloads();
    });
  }
}

function queueTracks(tracks: MusicTrack[], standalone: boolean): void {
  const store = useDownloadsStore.getState();
  const now = Date.now();
  tracks.forEach((track, index) => {
    if (track.source === 'catalog') return;
    const existing = store.tracks[track.id];
    if (existing) {
      if (standalone && !existing.standalone) store.patchTrack(track.id, { standalone: true });
      if (existing.state === 'failed') store.patchTrack(track.id, { state: 'queued', error: null });
      return;
    }
    store.upsertTrack({
      track,
      state: 'queued',
      progress: 0,
      fileUri: null,
      size: 0,
      standalone,
      isAtmos: false,
      error: null,
      // Keeps the order of the album / playlist in the queue
      downloadedAt: now + index,
    });
  });
  pumpDownloads();
}

/** Tracks still needed by a downloaded album or playlist */
function tracksInCollections(exceptKey?: string): Set<string> {
  const ids = new Set<string>();
  for (const [key, collection] of Object.entries(useDownloadsStore.getState().collections)) {
    if (key === exceptKey) continue;
    for (const id of collection.trackIds) ids.add(id);
  }
  return ids;
}

function removeTrackFile(id: string): void {
  const entry = useDownloadsStore.getState().tracks[id];
  if (!entry) return;
  deleteFile(entry.fileUri);
  useDownloadsStore.getState().removeTrackEntry(id);
}

export const downloads = {
  /** Songs downloaded on their own */
  downloadTracks(tracks: MusicTrack[]): void {
    queueTracks(tracks, true);
  },

  /** Album or playlist: its songs, and the collection itself for the "Downloaded" section */
  downloadCollection(
    collection: Omit<OfflineCollection, 'trackIds' | 'downloadedAt'>,
    tracks: MusicTrack[],
  ): void {
    const playable = tracks.filter((track) => track.source !== 'catalog');
    useDownloadsStore.getState().upsertCollection({
      ...collection,
      trackIds: playable.map((track) => track.id),
      downloadedAt: Date.now(),
    });
    queueTracks(playable, false);
  },

  removeTrack(id: string): void {
    const keep = tracksInCollections();
    if (keep.has(id)) {
      useDownloadsStore.getState().patchTrack(id, { standalone: false });
      return;
    }
    removeTrackFile(id);
  },

  removeCollection(type: OfflineCollection['type'], id: string): void {
    const key = collectionKey(type, id);
    const collection = useDownloadsStore.getState().collections[key];
    if (!collection) return;
    const keep = tracksInCollections(key);
    for (const trackId of collection.trackIds) {
      const entry = useDownloadsStore.getState().tracks[trackId];
      if (entry && !entry.standalone && !keep.has(trackId)) removeTrackFile(trackId);
    }
    useDownloadsStore.getState().removeCollectionEntry(type, id);
  },

  removeAll(): void {
    for (const entry of Object.values(useDownloadsStore.getState().tracks))
      deleteFile(entry.fileUri);
    for (const uri of Object.values(useDownloadsStore.getState().covers)) deleteFile(uri);
    useDownloadsStore.getState().reset();
  },

  retryFailed(): void {
    for (const entry of Object.values(useDownloadsStore.getState().tracks)) {
      if (entry.state === 'failed')
        useDownloadsStore.getState().patchTrack(entry.track.id, { state: 'queued', error: null });
    }
    pumpDownloads();
  },

  /** Bytes used by the downloaded songs */
  usedBytes(): number {
    return Object.values(useDownloadsStore.getState().tracks).reduce(
      (total, entry) => total + (entry.size || 0),
      0,
    );
  },
};
