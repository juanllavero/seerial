import Storage from 'expo-sqlite/kv-store';

/** Small synchronous key-value store for settings and session data (not secrets). */
export const kv = {
  getString(key: string): string | null {
    try {
      return Storage.getItemSync(key);
    } catch {
      return null;
    }
  },

  setString(key: string, value: string | null): void {
    try {
      if (value === null) Storage.removeItemSync(key);
      else Storage.setItemSync(key, value);
    } catch {
      // Losing a setting is not worth crashing for
    }
  },

  getJson<T>(key: string, fallback: T): T {
    const raw = kv.getString(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },

  setJson(key: string, value: unknown): void {
    kv.setString(key, value === null || value === undefined ? null : JSON.stringify(value));
  },
};
