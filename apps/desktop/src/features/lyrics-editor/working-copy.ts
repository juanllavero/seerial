/**
 * Work in progress kept on this device: what is not saved yet, and what the files cannot hold
 * (syllables that wait for their times, lines without a time). It belongs to an exact version of
 * the files (`base`): if they change elsewhere, the copy is of no use and it is ignored.
 */

const PREFIX = 'editor-copy:';
const MAX_COPIES = 25;

interface WorkingCopy<T> {
  base: string;
  savedAt: number;
  /** It has changes that were never written to the server */
  unsaved: boolean;
  data: T;
}

export function readWorkingCopy<T>(key: string, base: string): WorkingCopy<T> | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    const copy = raw ? (JSON.parse(raw) as WorkingCopy<T>) : null;
    return copy?.base === base ? copy : null;
  } catch {
    return null;
  }
}

/** Removes the copies nobody has touched for longest, to make room */
function prune(keep: number): void {
  const copies = Object.keys(window.localStorage)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => {
      try {
        return { key, savedAt: JSON.parse(window.localStorage.getItem(key) ?? '').savedAt ?? 0 };
      } catch {
        return { key, savedAt: 0 };
      }
    })
    .sort((a, b) => b.savedAt - a.savedAt);
  for (const { key } of copies.slice(keep)) window.localStorage.removeItem(key);
}

export function writeWorkingCopy<T>(key: string, base: string, unsaved: boolean, data: T): void {
  const copy: WorkingCopy<T> = { base, savedAt: Date.now(), unsaved, data };
  const text = JSON.stringify(copy);
  try {
    window.localStorage.setItem(PREFIX + key, text);
    prune(MAX_COPIES);
  } catch {
    try {
      prune(3);
      window.localStorage.setItem(PREFIX + key, text);
    } catch {
      // No room for it: the editor works the same without the copy
    }
  }
}

export function removeWorkingCopy(key: string): void {
  window.localStorage.removeItem(PREFIX + key);
}
