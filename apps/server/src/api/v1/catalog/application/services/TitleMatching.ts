import { normalizeText } from './SourceMatching';

/**
 * Key to compare titles between the catalog and the library: lower case, no accents, without
 * the decorations that differ between sources ("(feat. X)", "- Remastered 2011", "[Live]"...).
 */
export function titleKey(title: string): string {
  const withoutDecorations = title
    .replace(
      /\s*[([][^)\]]*(feat|ft\.|with|remaster|version|edit|mono|stereo|deluxe|bonus)[^)\]]*[)\]]/gi,
      '',
    )
    .replace(/\s+-\s+(.*remaster.*|.*version.*|.*edit.*|mono|stereo)$/i, '')
    .replace(/\s+(feat|ft)\.?\s.*$/i, '');
  return normalizeText(withoutDecorations || title);
}

export function artistKey(name: string): string {
  return normalizeText(name.replace(/^the\s+/i, ''));
}

/** Accepted duration difference (seconds) between two files of the same recording */
export const SAME_SONG_DURATION_TOLERANCE_S = 4;
