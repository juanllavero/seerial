import type { MusicTrack } from '@seerial/domain';
import { create } from 'zustand';
import { collectionKey, type OfflineCollection, type OfflineTrack, offlineDb } from './offline-db';

interface DownloadsState {
  loaded: boolean;
  tracks: Record<string, OfflineTrack>;
  collections: Record<string, OfflineCollection>;
  /** Server cover → file on the device */
  covers: Record<string, string>;
  load: () => void;
  upsertTrack: (entry: OfflineTrack) => void;
  patchTrack: (id: string, patch: Partial<OfflineTrack>, persist?: boolean) => void;
  removeTrackEntry: (id: string) => void;
  upsertCollection: (collection: OfflineCollection) => void;
  removeCollectionEntry: (type: OfflineCollection['type'], id: string) => void;
  setCover: (src: string, uri: string) => void;
  reset: () => void;
}

export const useDownloadsStore = create<DownloadsState>((set, get) => ({
  loaded: false,
  tracks: {},
  collections: {},
  covers: {},

  load: () => {
    if (get().loaded) return;
    const tracks: Record<string, OfflineTrack> = {};
    for (const entry of offlineDb.loadTracks()) {
      // Interrupted when the app was closed: they start again
      tracks[entry.track.id] =
        entry.state === 'downloading' ? { ...entry, state: 'queued', progress: 0 } : entry;
    }
    const collections: Record<string, OfflineCollection> = {};
    for (const collection of offlineDb.loadCollections()) {
      collections[collectionKey(collection.type, collection.id)] = collection;
    }
    set({ loaded: true, tracks, collections, covers: offlineDb.loadCovers() });
  },

  upsertTrack: (entry) => {
    offlineDb.saveTrack(entry);
    set((state) => ({ tracks: { ...state.tracks, [entry.track.id]: entry } }));
  },

  patchTrack: (id, patch, persist = true) => {
    const current = get().tracks[id];
    if (!current) return;
    const next = { ...current, ...patch };
    if (persist) offlineDb.saveTrack(next);
    set((state) => ({ tracks: { ...state.tracks, [id]: next } }));
  },

  removeTrackEntry: (id) => {
    offlineDb.deleteTrack(id);
    set((state) => {
      const { [id]: _removed, ...tracks } = state.tracks;
      return { tracks };
    });
  },

  upsertCollection: (collection) => {
    offlineDb.saveCollection(collection);
    set((state) => ({
      collections: {
        ...state.collections,
        [collectionKey(collection.type, collection.id)]: collection,
      },
    }));
  },

  removeCollectionEntry: (type, id) => {
    offlineDb.deleteCollection(type, id);
    set((state) => {
      const { [collectionKey(type, id)]: _removed, ...collections } = state.collections;
      return { collections };
    });
  },

  setCover: (src, uri) => {
    offlineDb.saveCover(src, uri);
    set((state) => ({ covers: { ...state.covers, [src]: uri } }));
  },

  reset: () => {
    offlineDb.clear();
    set({ tracks: {}, collections: {}, covers: {} });
  },
}));

/** Downloaded file of a song, if it is ready on the device */
export function offlineFileOf(trackId: string): string | null {
  const entry = useDownloadsStore.getState().tracks[trackId];
  return entry?.state === 'done' ? entry.fileUri : null;
}

/** Tracks ready to play without the server, newest first */
export function selectDownloadedTracks(state: {
  tracks: Record<string, OfflineTrack>;
}): MusicTrack[] {
  return Object.values(state.tracks)
    .filter((entry) => entry.state === 'done')
    .sort((a, b) => b.downloadedAt - a.downloadedAt)
    .map((entry) => entry.track);
}
