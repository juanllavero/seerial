import type { EnhancedLyricsLine, LyricsLine, PlainLyricsLine } from '../interfaces/domain-media';

export interface LyricSegment {
  text: string;
  startTime: number;
  endTime: number | null;
  alignmentTrackIndex?: number;
}

export interface LyricDisplayLine {
  text: string;
  isEnhanced: boolean;
  segments: LyricSegment[];
  alignmentTrackWidths?: number[];
}

export interface LyricGroup {
  time: number;
  agent: 'v1' | 'v2';
  /** Main content lines: original text and optional pronunciation. No translation. */
  lines: LyricDisplayLine[];
  /** Synced background/chorus vocal segments (from TTML x-bg spans). */
  backgroundVocals?: LyricSegment[];
  /** Translation text with parenthesized background-vocal content removed. */
  translationText?: string;
  /** Parenthesized content extracted from the translation line (no sync). */
  translationBackgroundVocals?: string;
}

function toTimeKey(time: number) {
  return Math.round(time * 1000);
}

function buildAlignmentTrackWidths(trackTimeKeys: number[]) {
  return trackTimeKeys.map((timeKey, index) => {
    const nextTimeKey = trackTimeKeys[index + 1];
    const previousTimeKey = trackTimeKeys[index - 1];
    const durationMs = nextTimeKey
      ? nextTimeKey - timeKey
      : previousTimeKey
        ? timeKey - previousTimeKey
        : 420;

    return Math.max(1, Number((durationMs / 260).toFixed(2)));
  });
}

function buildAlignedLine(
  text: string,
  isEnhanced: boolean,
  segments: LyricSegment[],
  trackIndexByTimeKey: Map<number, number>,
  alignmentTrackWidths: number[],
): LyricDisplayLine {
  return {
    text,
    isEnhanced,
    alignmentTrackWidths,
    segments: segments.map((segment) => ({
      ...segment,
      alignmentTrackIndex: trackIndexByTimeKey.get(toTimeKey(segment.startTime)),
    })),
  };
}

/** One synchronized column: a piece of the original text and its transliteration. */
export interface AlignedPair {
  orig?: LyricSegment;
  pron?: LyricSegment;
}

let wordSegmenter: Intl.Segmenter | null | undefined;

function getWordSegmenter(): Intl.Segmenter | null {
  if (wordSegmenter === undefined) {
    try {
      wordSegmenter =
        typeof Intl.Segmenter === 'function'
          ? new Intl.Segmenter(undefined, { granularity: 'word' })
          : null;
    } catch {
      wordSegmenter = null;
    }
  }
  return wordSegmenter;
}

/**
 * Groups the synchronized columns into words, so the original text and its transliteration can
 * be drawn together ("居る" over "iru") instead of syllable by syllable. A word ends at a space
 * of either text, or where the dictionary of `Intl.Segmenter` (which knows Japanese and Chinese
 * words) puts a boundary of the original text.
 */
export function groupAlignedPairsIntoWords<T extends AlignedPair>(pairs: T[]): T[][] {
  const segmenter = getWordSegmenter();
  const boundaries = new Set<number>();

  if (segmenter) {
    const fullText = pairs.map((pair) => pair.orig?.text ?? '').join('');
    for (const part of segmenter.segment(fullText)) boundaries.add(part.index);
  }

  const words: T[][] = [];
  let offset = 0;

  for (const pair of pairs) {
    const current = words.at(-1);
    const previous = current?.at(-1);
    const endsWithSpace =
      /\s$/.test(previous?.orig?.text ?? '') || /\s$/.test(previous?.pron?.text ?? '');
    const continuesWord =
      !!previous && !endsWithSpace && !!segmenter && !boundaries.has(offset) && !!pair.orig;

    if (current && continuesWord) current.push(pair);
    else words.push([pair]);

    offset += pair.orig?.text.length ?? 0;
  }

  return words;
}

function wordsToSegments(words: EnhancedLyricsLine['original']): LyricSegment[] {
  return words.map((w) => ({
    text: w.text,
    startTime: w.startTime,
    endTime: w.endTime,
  }));
}

function buildEnhancedWordLines(
  words: EnhancedLyricsLine,
  showPronunciation: boolean,
  out: LyricDisplayLine[],
) {
  const origSegments = wordsToSegments(words.original);
  const origText =
    origSegments
      .map((s) => s.text)
      .join('')
      .trim() || '♪';

  if (showPronunciation && words.pronunciation?.length) {
    const pronSegments = wordsToSegments(words.pronunciation);
    const pronText = pronSegments
      .map((s) => s.text)
      .join('')
      .trim();

    const alignedTimeKeys = Array.from(
      new Set([
        ...origSegments.map((s) => toTimeKey(s.startTime)),
        ...pronSegments.map((s) => toTimeKey(s.startTime)),
      ]),
    ).sort((a, b) => a - b);

    const trackIndexByTimeKey = new Map(alignedTimeKeys.map((k, i) => [k, i]));
    const alignmentTrackWidths = buildAlignmentTrackWidths(alignedTimeKeys);

    out.push(
      buildAlignedLine(origText, true, origSegments, trackIndexByTimeKey, alignmentTrackWidths),
    );
    out.push(
      buildAlignedLine(pronText, true, pronSegments, trackIndexByTimeKey, alignmentTrackWidths),
    );
  } else {
    out.push({ text: origText, isEnhanced: true, segments: origSegments });
  }
}

function buildPlainTextLines(
  plainText: PlainLyricsLine,
  showPronunciation: boolean,
  out: LyricDisplayLine[],
) {
  if (plainText.original) {
    out.push({ text: plainText.original, isEnhanced: false, segments: [] });
  }

  if (showPronunciation && plainText.pronunciation) {
    out.push({
      text: plainText.pronunciation,
      isEnhanced: false,
      segments: [],
    });
  }
}

/**
 * Splits a translation string into the main text and the parenthesized background-vocal
 * excerpt, if present. E.g. "Pero sin mí (Solo eres tú)" →
 * { text: "Pero sin mí", backgroundVocals: "(Solo eres tú)" }
 */
function splitTranslation(raw: string): {
  text: string;
  backgroundVocals?: string;
} {
  const match = /\(([^)]+)\)/.exec(raw);
  if (!match) return { text: raw.trim() };
  const backgroundVocals = raw.slice(match.index, match.index + match[0].length).trim();
  const text = (raw.slice(0, match.index) + raw.slice(match.index + match[0].length)).trim();
  return { text: text || '', backgroundVocals };
}

function buildDisplayLines(line: LyricsLine, showPronunciation: boolean): LyricDisplayLine[] {
  const out: LyricDisplayLine[] = [];

  if (line.words) {
    buildEnhancedWordLines(line.words, showPronunciation, out);

    // A transliteration that is not timed per word (line-level) goes as an unsynced row below.
    if (showPronunciation && !line.words.pronunciation?.length && line.plainText?.pronunciation) {
      out.push({ text: line.plainText.pronunciation, isEnhanced: false, segments: [] });
    }
  } else if (line.plainText) {
    buildPlainTextLines(line.plainText, showPronunciation, out);
  }

  return out;
}

export function buildLyricGroups(
  lyrics: LyricsLine[],
  {
    showPronunciation,
    showTranslation,
  }: {
    showPronunciation: boolean;
    showTranslation: boolean;
  },
): LyricGroup[] {
  const groups: LyricGroup[] = [];

  for (const line of lyrics) {
    if (line.isBlank) {
      groups.push({
        time: line.startTime,
        agent: line.agent,
        lines: [{ text: '♪', isEnhanced: false, segments: [] }],
      });
      continue;
    }

    const displayLines = buildDisplayLines(line, showPronunciation);
    const backgroundVocals = line.words?.backgroundVocals?.length
      ? wordsToSegments(line.words.backgroundVocals)
      : undefined;

    let translationText: string | undefined;
    let translationBackgroundVocals: string | undefined;
    if (showTranslation && line.translation) {
      const split = splitTranslation(line.translation);
      translationText = split.text || undefined;
      translationBackgroundVocals = split.backgroundVocals;
    }

    if (displayLines.length > 0) {
      groups.push({
        time: line.startTime,
        agent: line.agent,
        lines: displayLines,
        backgroundVocals,
        translationText,
        translationBackgroundVocals,
      });
    }
  }

  return groups;
}
