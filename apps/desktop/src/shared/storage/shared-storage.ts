import { invoke } from '@tauri-apps/api/core';

/**
 * Mirrors the settings, servers and sessions of `localStorage` in a file of the user's computer
 * (see src-tauri/src/shared_storage.rs), so the development and installed apps share them.
 */
const isShared = (key: string) =>
  key.startsWith('auth:') || key === 'app-settings' || key === 'music_atmos_enabled';

let pendingWrites: Promise<unknown> = Promise.resolve();

function save(changes: Record<string, string | null>): void {
  // One after another: the last value of a key must be the one that stays
  pendingWrites = pendingWrites
    .then(() => invoke('save_shared_storage', { changes }))
    .catch((error: unknown) => console.error('Could not save the shared settings', error));
}

/** Resolves once everything changed so far is in the file. To await before reloading the app. */
export const flushSharedStorage = (): Promise<unknown> => pendingWrites;

function sharedKeys(): string[] {
  return Object.keys(localStorage).filter(isShared);
}

function mirrorChanges(): void {
  const { setItem, removeItem } = Storage.prototype;

  Storage.prototype.setItem = function (key: string, value: string) {
    setItem.call(this, key, value);
    if (this === window.localStorage && isShared(key)) save({ [key]: String(value) });
  };
  Storage.prototype.removeItem = function (key: string) {
    removeItem.call(this, key);
    if (this === window.localStorage && isShared(key)) save({ [key]: null });
  };
}

/** Must finish before any module that reads `localStorage` is imported. */
export async function initSharedStorage(): Promise<void> {
  try {
    const entries = await invoke<Record<string, string> | null>('load_shared_storage');

    if (entries) {
      // The file wins: what is not in it was removed from the other app
      for (const key of sharedKeys()) {
        if (!(key in entries)) localStorage.removeItem(key);
      }
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
    } else {
      // First run: what this app already had becomes the shared data
      save(Object.fromEntries(sharedKeys().map((key) => [key, localStorage.getItem(key)])));
    }

    mirrorChanges();
  } catch (error) {
    // The app works with its own data, and the file is left untouched
    console.error('Could not load the shared settings', error);
  }
}
