/**
 * Decides which fields of a song or an album follow the tags of its files.
 *
 * The tags read the last time are stored, so there are three versions of each field: what the tag
 * said then, what it says now and what is stored. A field follows its tag when the tag changed and
 * what is stored is still the old tag; a stored value that differs was edited, and stays.
 */

type TagSet = object & { baseline?: boolean };

export interface TagMergeOptions {
  /** The file is not the one that was analyzed: it was replaced or its tags were written */
  fileChanged: boolean;
  /** The user asked to read the tags again */
  force?: boolean;
}

export interface TagMerge<T> {
  /** Fields to save in the song or the album */
  patch: Partial<T>;
  /** Tags to remember, or null when the remembered ones are still right */
  remember: T | null;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const isEmpty = (value: unknown) =>
  value === null ||
  value === undefined ||
  value === '' ||
  value === 0 ||
  (Array.isArray(value) && value.length === 0);

export function mergeFileTags<T extends TagSet>(
  current: Partial<Record<keyof T, unknown>>,
  previous: T | null | undefined,
  tags: T,
  { fileChanged, force = false }: TagMergeOptions,
): TagMerge<T> {
  const patch: Record<string, unknown> = {};
  const fields = Object.keys(tags).filter((field) => field !== 'baseline') as (keyof T & string)[];

  // Without tags of the file that was analyzed there is nothing to compare with: what is stored
  // may come from a file that is gone. Remembered tags that are only a baseline are good to detect
  // the next change, but not to tell an edit apart when the user asks for the tags of the file
  const unknownOrigin = !previous || (force && previous.baseline === true);

  for (const field of fields) {
    const next = tags[field];
    if (same(current[field], next)) continue;

    if (unknownOrigin) {
      if (!fileChanged && !force) continue;
      // A file without a tag says nothing about it
      if (isEmpty(next)) continue;
      patch[field] = next;
      continue;
    }

    const before = previous[field];
    if (same(before, next)) continue;
    if (same(current[field], before)) patch[field] = next;
  }

  if (unknownOrigin && !fileChanged && !force) {
    return { patch: {}, remember: previous ? null : ({ ...tags, baseline: true } as T) };
  }

  // Only a change of the file or a request of the user turn a baseline into known tags
  if (previous?.baseline && !fileChanged && !force) return { patch: {}, remember: null };

  const remembered = { ...tags };
  delete remembered.baseline;
  return {
    patch: patch as Partial<T>,
    remember: same(previous, remembered) ? null : remembered,
  };
}
