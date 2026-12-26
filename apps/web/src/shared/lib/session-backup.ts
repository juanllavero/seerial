/**
 * Keeps a copy of the session (server, user and token: the `auth:` keys of `localStorage`) in
 * IndexedDB. If the browser empties `localStorage` (storage pressure, privacy settings that clear
 * it, a manual "clear data" of only that storage...) the session comes back from the copy, and the
 * user is not asked to sign in again while the server still accepts the token.
 */

const DB_NAME = 'seerial';
const STORE = 'session';
const isSessionKey = (key: string) => key.startsWith('auth:');

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readAll(db: IDBDatabase): Promise<Record<string, string>> {
  return new Promise((resolve, reject) => {
    const entries: Record<string, string> = {};
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve(entries);
        return;
      }
      if (typeof cursor.value === 'string') entries[String(cursor.key)] = cursor.value;
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  });
}

function write(db: IDBDatabase, changes: Record<string, string | null>): void {
  try {
    const store = db.transaction(STORE, 'readwrite').objectStore(STORE);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) store.delete(key);
      else store.put(value, key);
    }
  } catch (error) {
    console.error('Could not keep a copy of the session', error);
  }
}

function sessionKeys(): string[] {
  return Object.keys(localStorage).filter(isSessionKey);
}

/** Every later change of the session in `localStorage` is copied too. */
function mirrorChanges(db: IDBDatabase): void {
  const { setItem, removeItem, clear } = Storage.prototype;

  Storage.prototype.setItem = function (key: string, value: string) {
    setItem.call(this, key, value);
    if (this === window.localStorage && isSessionKey(key)) write(db, { [key]: String(value) });
  };
  Storage.prototype.removeItem = function (key: string) {
    removeItem.call(this, key);
    if (this === window.localStorage && isSessionKey(key)) write(db, { [key]: null });
  };
  Storage.prototype.clear = function () {
    const removed = this === window.localStorage ? sessionKeys() : [];
    clear.call(this);
    if (removed.length) write(db, Object.fromEntries(removed.map((key) => [key, null])));
  };
}

/** Must finish before any module that reads `localStorage` (the stores) is imported. */
export async function restoreSession(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    // Asks the browser not to evict the storage of the app when it runs short of space
    void navigator.storage?.persist?.().catch(() => undefined);

    const db = await openDatabase();
    const saved = await readAll(db);

    // `localStorage` wins when it has the key (it is written first); what it lost comes back
    const missing: Record<string, string | null> = {};
    for (const [key, value] of Object.entries(saved)) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
    for (const key of sessionKeys()) {
      const value = localStorage.getItem(key);
      if (saved[key] !== value) missing[key] = value;
    }
    if (Object.keys(missing).length) write(db, missing);

    mirrorChanges(db);
  } catch (error) {
    // The app works with `localStorage` alone
    console.error('Could not restore the copy of the session', error);
  }
}
