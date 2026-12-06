import { invoke } from '@tauri-apps/api/core';
import { createWithEqualityFn } from 'zustand/traditional';
import { type Catalog, type DownloadEntry, emptyCatalog, videoKey } from './types';

const SAVE_DELAY_MS = 500;

interface DownloadsState {
  catalog: Catalog;
  loaded: boolean;
  /** Folder used when the user did not choose one */
  defaultFolder: string;
  load: () => Promise<void>;
  update: (change: (catalog: Catalog) => Catalog) => void;
  patchEntry: (key: string, patch: Partial<DownloadEntry>) => void;
}

let saveTimer: number | undefined;

/** At most once per delay: progress events never stop the catalog from being saved. */
function save() {
  if (saveTimer !== undefined) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = undefined;
    const catalog = JSON.stringify(useDownloadsStore.getState().catalog);
    invoke('downloads_save', { catalog }).catch((error) =>
      console.error('Could not save the downloads', error),
    );
  }, SAVE_DELAY_MS);
}

export const useDownloadsStore = createWithEqualityFn<DownloadsState>((set, get) => ({
  catalog: emptyCatalog(),
  loaded: false,
  defaultFolder: '',

  load: async () => {
    try {
      const [text, defaultFolder] = await Promise.all([
        invoke<string | null>('downloads_load'),
        invoke<string>('downloads_default_folder'),
      ]);
      const catalog = { ...emptyCatalog(), ...(text ? JSON.parse(text) : {}) };
      set({ catalog, defaultFolder, loaded: true });
    } catch (error) {
      console.error('Could not read the downloads', error);
      // Not saved over a catalog that could not be read until something changes
      set({ loaded: true });
    }
  },

  update: (change) => {
    set({ catalog: change(get().catalog) });
    save();
  },

  patchEntry: (key, patch) => {
    const entry = get().catalog.entries[key];
    if (!entry) return;
    get().update((catalog) => ({
      ...catalog,
      entries: { ...catalog.entries, [key]: { ...entry, ...patch } },
    }));
  },
}));

export const getCatalog = () => useDownloadsStore.getState().catalog;

export const downloadsFolder = () => {
  const { catalog, defaultFolder } = useDownloadsStore.getState();
  return catalog.folder || defaultFolder;
};

/** The finished download of a video, if there is one. */
export function downloadedVideo(videoId: string): DownloadEntry | undefined {
  const entry = getCatalog().entries[videoKey(videoId)];
  return entry?.status === 'done' ? entry : undefined;
}

export const hasFinishedDownloads = (catalog: Catalog) =>
  Object.values(catalog.entries).some((entry) => entry.status === 'done');
