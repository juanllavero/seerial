import { alignTransliterationTexts, type LyricWord } from '@seerial/domain';

/**
 * Line-level transliteration ("kowaba ru kokoro") → one piece per synchronized original word.
 * The alignment itself lives in `@seerial/domain`, where the lyrics editor uses it too.
 */
export function alignTransliteration(
  words: LyricWord[],
  pronunciation: string,
): LyricWord[] | null {
  const pieces = alignTransliterationTexts(
    words.map((word) => word.text),
    pronunciation,
  );
  if (!pieces) return null;
  return pieces.map(({ index, text }) => ({
    text,
    startTime: words[index].startTime,
    endTime: words[index].endTime,
  }));
}
