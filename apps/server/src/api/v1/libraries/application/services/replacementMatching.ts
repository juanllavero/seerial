import path from 'node:path';
import { foldSearchText } from '@/utils/searchText';

/** What is known of a file, from the database (a missing one) or from disk (a new one) */
export interface FileCandidate {
  path: string;
  size?: number | null;
  /** Modification time in ms */
  modifiedAt?: number | null;
  /** Only for songs: from the database, or from the tags of the new file */
  title?: string | null;
  trackNumber?: number | null;
  discNumber?: number | null;
}

export type MatchScope =
  /** A song of an album */
  | 'album'
  /** A song of a folder playlist */
  | 'playlist'
  /** A video in the folder of its movie */
  | 'movie'
  /** A movie loose in the root of a library, next to other movies */
  | 'loose-movie'
  | 'episode';

export interface Replacement {
  from: string;
  to: string;
}

const stemOf = (file: string) => foldSearchText(path.parse(file).name);

/** "Song (2011 Remaster)" and "song [Live]" are versions of "song" */
const baseTitle = (title: string | null | undefined) =>
  foldSearchText((title ?? '').replace(/\([^)]*\)|\[[^\]]*\]/g, ''))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** S01E02, s1.e2, 1x02. Files with several episodes have all their numbers in the key */
export function episodeKey(file: string): string | null {
  const name = path.parse(file).name;
  const standard = /s(\d{1,2})[\s._-]*((?:e\d{1,4}[\s._-]*)+)/i.exec(name);
  if (standard) {
    const episodes = [...standard[2].matchAll(/e(\d+)/gi)].map((match) => Number(match[1]));
    return `${Number(standard[1])}:${episodes.join(',')}`;
  }
  const cross = /(?:^|[^\d])(\d{1,2})x(\d{2,3})(?!\d)/i.exec(name);
  return cross ? `${Number(cross[1])}:${Number(cross[2])}` : null;
}

type KeyOf = (file: FileCandidate) => string | null;

const sameFile: KeyOf = (file) =>
  file.size && file.modifiedAt ? `${file.size}:${Math.floor(file.modifiedAt)}` : null;
const sameName: KeyOf = (file) => stemOf(file.path) || null;
const sameEpisode: KeyOf = (file) => episodeKey(file.path);
const sameTrack: KeyOf = (file) =>
  file.trackNumber && file.trackNumber > 0 ? `${file.discNumber || 1}:${file.trackNumber}` : null;
const sameTitle: KeyOf = (file) => baseTitle(file.title) || null;

/** From the strongest evidence to the weakest */
const RULES: Record<MatchScope, KeyOf[]> = {
  album: [sameFile, sameName, sameTrack, sameTitle],
  playlist: [sameFile, sameName, sameTitle],
  movie: [sameFile, sameName],
  'loose-movie': [sameFile, sameName],
  episode: [sameFile, sameName, sameEpisode],
};

/**
 * Pairs the files that disappeared from a folder with the ones that appeared in it. A pair is only
 * made when a rule points to exactly one file on each side: in doubt nothing is paired, because a
 * wrong pair would give a file the history, position and edits of another one.
 *
 * `missing` and `added` must be the files of one folder.
 */
export function matchReplacements(
  scope: MatchScope,
  missing: FileCandidate[],
  added: FileCandidate[],
): Replacement[] {
  const result: Replacement[] = [];
  let left = [...missing];
  let right = [...added];

  for (const keyOf of RULES[scope]) {
    if (left.length === 0 || right.length === 0) break;

    const newByKey = groupBy(right, keyOf);
    for (const [key, olds] of groupBy(left, keyOf)) {
      const news = newByKey.get(key);
      if (olds.length !== 1 || news?.length !== 1) continue;
      result.push({ from: olds[0].path, to: news[0].path });
    }

    left = left.filter((file) => !result.some((pair) => pair.from === file.path));
    right = right.filter((file) => !result.some((pair) => pair.to === file.path));
  }

  // The only video of a movie, replaced by the only new one: the names of two releases of the same
  // movie can have nothing in common
  if (scope === 'movie' && missing.length === 1 && added.length === 1 && result.length === 0) {
    result.push({ from: missing[0].path, to: added[0].path });
  }

  return result;
}

function groupBy(files: FileCandidate[], keyOf: KeyOf): Map<string, FileCandidate[]> {
  const groups = new Map<string, FileCandidate[]>();
  for (const file of files) {
    const key = keyOf(file);
    if (key === null) continue;
    groups.set(key, [...(groups.get(key) ?? []), file]);
  }
  return groups;
}
