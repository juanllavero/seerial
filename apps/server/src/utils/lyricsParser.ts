import type { EnhancedLyricsLine, LyricsLine, LyricWord, PlainLyricsLine } from '@seerial/domain';

import { alignTransliteration } from './transliterationAlignment';

// ─── Text Helpers ─────────────────────────────────────────────────────────────

/** Same text apart from spacing, letter case and full-width forms. */
function isSameText(a: string, b: string): boolean {
  const normalize = (value: string) =>
    value.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
  return normalize(a) === normalize(b);
}

// ─── Time Helpers ──────────────────────────────────────────────────────────────

/** Parses `MM:SS.ms` (LRC) to seconds. */
function parseLrcTime(t: string): number {
  const i = t.indexOf(':');
  return parseInt(t.slice(0, i), 10) * 60 + parseFloat(t.slice(i + 1));
}

const TTML_METRIC_UNITS: Record<string, number> = { ms: 0.001, s: 1, m: 60, h: 3600 };

/**
 * Parses TTML time expressions to seconds.
 * Supports clock time (`SS.mmm`, `M:SS.mmm`, `H:MM:SS.mmm`, with or without leading zeros)
 * and offset time with a metric suffix (`0.529s`, `1500ms`, `2.5m`).
 */
function parseTtmlTime(t: string): number {
  const value = t.trim();
  const metric = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(value);
  if (metric) return parseFloat(metric[1]) * TTML_METRIC_UNITS[metric[2]];

  const parts = value.split(':');
  if (parts.length === 1) return parseFloat(parts[0]);
  if (parts.length === 2) return parseInt(parts[0], 10) * 60 + parseFloat(parts[1]);
  return parseInt(parts[0], 10) * 3600 + parseInt(parts[1], 10) * 60 + parseFloat(parts[2]);
}

// ─── LRC / ELRC Parsing ───────────────────────────────────────────────────────

interface RawLrcLine {
  startTime: number;
  isBlank: boolean;
  text?: string;
  words?: LyricWord[];
}

const LRC_LINE_RE = /^\[(\d+:\d+\.\d+)\](.*)/;
const ELRC_INLINE_RE = /<\d+:\d+\.\d+>/;
const ELRC_TOKEN_RE = /<(\d+:\d+\.\d+)>([^<]*)/g;

function parseElrcWords(rest: string): LyricWord[] {
  const tokens: { time: number; text: string }[] = [];

  for (const m of rest.matchAll(new RegExp(ELRC_TOKEN_RE.source, 'g'))) {
    // trimStart only: preserve trailing space so the word boundary from
    // the original file is kept (e.g. "a" stays "a", not " a",
    // while "Revolved " keeps its trailing space).
    tokens.push({ time: parseLrcTime(m[1]), text: m[2].trimStart() });
  }

  const words: LyricWord[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const { text, time } = tokens[i];
    if (!text) continue;
    words.push({
      text,
      startTime: time,
      endTime: tokens[i + 1]?.time ?? time + 0.5,
    });
  }
  return words;
}

/** A byte order mark at the start of a file is not part of its text (Node keeps it when reading) */
function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function parseLrc(content: string): RawLrcLine[] {
  const result: RawLrcLine[] = [];
  for (const raw of stripBom(content).split(/\r?\n/)) {
    const m = LRC_LINE_RE.exec(raw);
    if (!m) continue;
    const startTime = parseLrcTime(m[1]);
    const rest = m[2];
    if (!rest.trim()) {
      result.push({ startTime, isBlank: true });
    } else if (ELRC_INLINE_RE.test(rest)) {
      result.push({ startTime, isBlank: false, words: parseElrcWords(rest) });
    } else {
      result.push({ startTime, isBlank: false, text: rest.trim() });
    }
  }
  return result;
}

// ─── TTML Parsing ─────────────────────────────────────────────────────────────

interface TtmlBodyLine {
  startTime: number;
  endTime: number;
  lineId: string;
  agent: 'v1' | 'v2';
  words: LyricWord[];
  backgroundVocals: LyricWord[];
  /** Populated when the line has no word-level spans (line-timed TTML). */
  text?: string;
}

function xmlAttr(tag: string, attr: string): string | undefined {
  const m = new RegExp(`(?:^|\\s)${attr}\\s*=\\s*(?:"([^"]+)"|'([^']+)')`).exec(tag);
  return m?.[1] ?? m?.[2];
}

/**
 * Extracts `LyricWord[]` from a flat sequence of simple `<span begin end>text</span>` elements.
 * Does NOT handle nested spans — call `parseSpans` for general TTML content.
 */
function extractSimpleSpanWords(content: string): LyricWord[] {
  const words: LyricWord[] = [];
  // `<span begin end/>` (self-closing) is a timed slot with no text, e.g. a syllable that has no
  // transliteration: it must not swallow the span that follows it.
  for (const m of content.matchAll(/<span\b([^>]*?)(?:\/>|>([\s\S]*?)<\/span>)([^<]*)/g)) {
    const inner = decodeXmlEntities((m[2] ?? '').replace(/\s+/g, ' ').trim());
    if (!inner) continue;
    const trailingSpace = /\s/.test(m[3]) ? ' ' : '';
    const text = inner + trailingSpace;
    const begin = xmlAttr(m[1], 'begin');
    const end = xmlAttr(m[1], 'end');
    if (!begin || !end) continue;
    words.push({
      text,
      startTime: parseTtmlTime(begin),
      endTime: parseTtmlTime(end),
    });
  }
  return words;
}

/**
 * Parses the span content of a `<p>` element.
 *
 * - Regular `<span begin end>text</span>` → `words`.
 * - `<span ttm:role="x-bg">` containers (background/chorus phrases) → `backgroundVocals`.
 *   Their inner timed spans are extracted with original timings so animations work.
 */
function parseSpans(content: string): {
  words: LyricWord[];
  backgroundVocals: LyricWord[];
} {
  const backgroundVocals: LyricWord[] = [];

  // Match containers whose body consists exclusively of child <span> elements
  // (i.e. no direct text), which is the shape of ttm:role="x-bg" blocks.
  // [^<]* on child content prevents matching further-nested containers.
  const BG_RE =
    /<span\b([^>]*ttm:role="x-bg"[^>]*)(?<!\/)>((?:\s*<span\b[^>]*>[^<]*<\/span>|\s*<span\b[^>]*\/>)*\s*)<\/span>/g;

  const cleanedContent = content.replace(BG_RE, (_full, _attrs, inner: string) => {
    backgroundVocals.push(...extractSimpleSpanWords(inner));
    return '';
  });

  return { words: extractSimpleSpanWords(cleanedContent), backgroundVocals };
}

/**
 * Lines of a TTML without timing (`itunes:timing="None"`, plain `<p>` lines): plain text at time 0,
 * which the clients show as unsynced lyrics.
 */
function parseUnsyncedTtmlBody(body: string): TtmlBodyLine[] {
  const lines: TtmlBodyLine[] = [];
  for (const m of body.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) {
    const text = decodeXmlEntities(
      m[2]
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    );
    if (!text) continue;
    lines.push({
      startTime: 0,
      endTime: 0,
      lineId: xmlAttr(m[1], 'itunes:key') ?? `L${lines.length + 1}`,
      agent: (xmlAttr(m[1], 'ttm:agent') ?? 'v1') !== 'v1' ? 'v2' : 'v1',
      words: [],
      backgroundVocals: [],
      text,
    });
  }
  return lines;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseTtmlBody(content: string): TtmlBodyLine[] {
  const bodyM = /<body\b[^>]*>([\s\S]*?)<\/body>/.exec(content);
  if (!bodyM) return [];

  if (!/<p\b[^>]*\sbegin="/.test(bodyM[1])) return parseUnsyncedTtmlBody(bodyM[1]);

  const lines: TtmlBodyLine[] = [];

  for (const m of bodyM[1].matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) {
    const begin = xmlAttr(m[1], 'begin');
    if (!begin) continue;
    // Some TTML files carry no `itunes:key` on their lines (and no `end` on some): the line
    // number stands in for the key, as Apple's own files number them (L1, L2, ...).
    const end = xmlAttr(m[1], 'end') ?? begin;
    const lineId = xmlAttr(m[1], 'itunes:key') ?? `L${lines.length + 1}`;
    const { words, backgroundVocals } = parseSpans(m[2]);
    const plainText =
      words.length === 0
        ? decodeXmlEntities(
            m[2]
              .replace(/<[^>]+>/g, '')
              .replace(/\s+/g, ' ')
              .trim(),
          ) || undefined
        : undefined;
    lines.push({
      startTime: parseTtmlTime(begin),
      endTime: parseTtmlTime(end),
      lineId,
      agent: (xmlAttr(m[1], 'ttm:agent') ?? 'v1') !== 'v1' ? 'v2' : 'v1',
      words,
      backgroundVocals,
      ...(plainText ? { text: plainText } : {}),
    });
  }
  return lines;
}

/**
 * Transliteration of one line. Word-timed TTML (`itunes:timing="Word"`) carries it as timed
 * `<span>` words; line-timed TTML carries it as one plain text per line, with no spans.
 */
interface TtmlPronunciation {
  /** Timed words; empty when the transliteration of the line is plain text. */
  words: LyricWord[];
  /** The whole line, in both cases. */
  text: string;
}

/**
 * Extracts the first transliteration block and returns a map of
 * `lineId → pronunciation`.
 */
function parseTtmlPronunciation(content: string): {
  map: Map<string, TtmlPronunciation>;
  /** In file order, `undefined` for a line with no transliteration. */
  ordered: (TtmlPronunciation | undefined)[];
} {
  const map = new Map<string, TtmlPronunciation>();
  const ordered: (TtmlPronunciation | undefined)[] = [];
  const transM = /<transliterations>([\s\S]*?)<\/transliterations>/.exec(content);
  if (!transM) return { map, ordered };

  const firstM = /<transliteration\b[^>]*>([\s\S]*?)<\/transliteration>/.exec(transM[1]);
  if (!firstM) return { map, ordered };

  for (const m of firstM[1].matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
    const lineRef = xmlAttr(m[1], 'for');
    if (!lineRef) continue;
    const { words } = parseSpans(m[2]);
    const text =
      words.length > 0
        ? words
            .map((w) => w.text)
            .join('')
            .trim()
        : decodeXmlEntities(
            m[2]
              .replace(/<[^>]+>/g, '')
              .replace(/\s+/g, ' ')
              .trim(),
          );
    const pronunciation = text ? { words, text } : undefined;
    ordered.push(pronunciation);
    if (pronunciation) map.set(lineRef, pronunciation);
  }
  return { map, ordered };
}

/**
 * Transliteration of each body line, by line id. Some files number the lines of the transliteration
 * differently from the lines of the body (L1… against L60991…), so no id matches; when that happens
 * and there is one transliteration per line, they are paired in file order.
 */
function pronunciationByLine(
  bodyLines: TtmlBodyLine[],
  { map, ordered }: ReturnType<typeof parseTtmlPronunciation>,
): Map<string, TtmlPronunciation> {
  const matched = bodyLines.filter((line) => map.has(line.lineId)).length;
  if (matched > 0 || ordered.length !== bodyLines.length) return map;

  const byOrder = new Map<string, TtmlPronunciation>();
  bodyLines.forEach((line, index) => {
    const pronunciation = ordered[index];
    if (pronunciation) byOrder.set(line.lineId, pronunciation);
  });
  return byOrder;
}

// ─── Merge Helpers ────────────────────────────────────────────────────────────

const BLANK_GAP_THRESHOLD_S = 5;

/** How far apart the start of a word and the start of its transliteration can be (seconds). */
const PRONUNCIATION_MATCH_TOLERANCE_S = 0.06;

/**
 * Maps pronunciation words onto original word slots using original timings.
 *
 * Words are paired by start time, so a syllable without transliteration (an empty or
 * self-closing span) leaves its own slot empty instead of shifting the rest of the line.
 * When the transliteration is not timed like the original, they are paired by position.
 * Unmatched slots are omitted.
 */
function mapByOrigTiming(origWords: LyricWord[], pronWords: LyricWord[]): LyricWord[] {
  const taken = new Set<number>();
  const byTime = origWords.map((ow) => {
    let best = -1;
    let bestDistance = PRONUNCIATION_MATCH_TOLERANCE_S;
    pronWords.forEach((pw, i) => {
      const distance = Math.abs(pw.startTime - ow.startTime);
      if (!taken.has(i) && distance <= bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    if (best < 0) return undefined;
    taken.add(best);
    return { text: pronWords[best].text, startTime: ow.startTime, endTime: ow.endTime };
  });

  if (taken.size >= Math.min(origWords.length, pronWords.length) * 0.8) {
    return byTime.filter((word): word is LyricWord => word !== undefined);
  }

  return origWords.flatMap((ow, i) => {
    const text = pronWords[i]?.text;
    if (!text) return [];
    return [{ text, startTime: ow.startTime, endTime: ow.endTime }];
  });
}

function buildEnhancedLine(
  orig: RawLrcLine & { words: LyricWord[] },
  pron: RawLrcLine | undefined,
  trans: string | undefined,
): LyricsLine {
  const pronWords =
    pron?.words?.length &&
    !isSameText(orig.words.map((w) => w.text).join(''), pron.words.map((w) => w.text).join(''))
      ? mapByOrigTiming(orig.words, pron.words)
      : undefined;
  const words: EnhancedLyricsLine = {
    original: orig.words,
    ...(pronWords?.length ? { pronunciation: pronWords } : {}),
  };
  return {
    agent: 'v1',
    startTime: orig.startTime,
    words,
    ...(trans ? { translation: trans } : {}),
  };
}

function buildPlainLine(
  orig: RawLrcLine & { text: string },
  pron: RawLrcLine | undefined,
  trans: string | undefined,
): LyricsLine {
  const pronText =
    pron?.text ?? (pron?.words?.length ? pron.words.map((w) => w.text).join('') : undefined);
  const plainText: PlainLyricsLine = {
    original: orig.text,
    ...(pronText && !isSameText(orig.text, pronText) ? { pronunciation: pronText } : {}),
  };
  return {
    agent: 'v1',
    startTime: orig.startTime,
    plainText,
    ...(trans ? { translation: trans } : {}),
  };
}

// ─── Public Build Functions ───────────────────────────────────────────────────

function parseTtmlTranslation(translationContent: string): string[] {
  const timed = parseLrc(translationContent);
  // A translation of an unsynced TTML has no timestamps: one translated line per text line.
  if (timed.length === 0) {
    return stripBom(translationContent)
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  }

  const lines: string[] = [];
  for (const line of timed) {
    if (!line.isBlank && line.text) lines.push(line.text);
  }
  return lines;
}

function buildTtmlLine(
  bl: TtmlBodyLine,
  pronMap: Map<string, TtmlPronunciation>,
  translation: string | undefined,
): LyricsLine {
  const originalText = bl.text ?? bl.words.map((word) => word.text).join('');
  const rawPron = pronMap.get(bl.lineId);
  // A line whose transliteration is the line itself (English lines of a Japanese song) has none.
  const pron = rawPron && !isSameText(originalText, rawPron.text) ? rawPron : undefined;

  if (bl.text && bl.words.length === 0) {
    const plainText: PlainLyricsLine = {
      original: bl.text,
      ...(pron?.text ? { pronunciation: pron.text } : {}),
    };
    return {
      agent: bl.agent,
      startTime: bl.startTime,
      plainText,
      ...(translation ? { translation } : {}),
    };
  }

  // Timed transliteration words are paired with the original ones; a line-level one is split
  // among them so it syncs and sits under each word like the timed kind.
  const pronunciation = pron?.words.length
    ? mapByOrigTiming(bl.words, pron.words)
    : pron
      ? (alignTransliteration(bl.words, pron.text) ?? undefined)
      : undefined;
  const words: EnhancedLyricsLine = {
    original: bl.words,
    ...(pronunciation?.length ? { pronunciation } : {}),
    ...(bl.backgroundVocals.length ? { backgroundVocals: bl.backgroundVocals } : {}),
  };
  return {
    agent: bl.agent,
    startTime: bl.startTime,
    words,
    // When it cannot be aligned with the words, it is shown as an unsynced row under the line.
    ...(pron?.text && !pronunciation?.length ? { plainText: { pronunciation: pron.text } } : {}),
    ...(translation ? { translation } : {}),
  };
}

/**
 * Parses a TTML lyric file and an optional plain-LRC translation into
 * a flat array of `LyricsLine` objects ready to be sent to clients.
 *
 * - Word-level timing comes from the TTML `<body>` spans.
 * - Pronunciation comes from the first `<transliteration>` block in `<head>`.
 * - Instrumental gaps greater than 5 s between consecutive lines produce a
 *   blank `LyricsLine` (`isBlank: true`).
 */
export function buildLyricsFromTtml(
  ttmlContent: string,
  translationContent?: string,
): LyricsLine[] {
  // Files saved from a JSON string keep its escaped quotes (begin=\"1.0\")
  const content = stripBom(ttmlContent).replace(/\\"/g, '"');
  const bodyLines = parseTtmlBody(content);
  const pronMap = pronunciationByLine(bodyLines, parseTtmlPronunciation(content));
  const transTextLines = translationContent ? parseTtmlTranslation(translationContent) : [];

  const result: LyricsLine[] = [];
  let transIdx = 0;

  for (let i = 0; i < bodyLines.length; i++) {
    const bl = bodyLines[i];
    result.push(buildTtmlLine(bl, pronMap, transTextLines[transIdx]));
    transIdx++;

    const nextStart = bodyLines[i + 1]?.startTime;
    if (nextStart !== undefined && nextStart - bl.endTime > BLANK_GAP_THRESHOLD_S) {
      result.push({ agent: 'v1', startTime: bl.endTime, isBlank: true });
    }
  }

  return result;
}

/**
 * Parses an LRC (or ELRC) original lyric file together with optional
 * pronunciation and translation LRC files into a flat array of `LyricsLine`
 * objects ready to be sent to clients.
 *
 * - If the original contains word-level timing (ELRC), `words` is populated.
 * - Otherwise `plainText` is populated.
 * - Pronunciation and translation non-blank lines are matched to original
 *   non-blank lines by index (same-line-count assumption).
 * - Blank LRC lines (`[MM:SS.ms]` with no text) are preserved as
 *   `{ isBlank: true }` entries.
 */
export function buildLyricsFromLrc(
  originalContent: string,
  pronunciationContent?: string,
  translationContent?: string,
): LyricsLine[] {
  const origLines = parseLrc(originalContent);
  const pronLines = pronunciationContent
    ? parseLrc(pronunciationContent).filter((l) => !l.isBlank)
    : [];
  const transLines = translationContent
    ? parseLrc(translationContent).filter((l) => !l.isBlank)
    : [];

  const result: LyricsLine[] = [];
  let idx = 0;

  for (const orig of origLines) {
    if (orig.isBlank) {
      result.push({ agent: 'v1', startTime: orig.startTime, isBlank: true });
      continue;
    }

    const pron = pronLines[idx];
    const trans = transLines[idx]?.text?.trim() || undefined;
    idx++;

    if (orig.words?.length) {
      result.push(buildEnhancedLine(orig as RawLrcLine & { words: LyricWord[] }, pron, trans));
    } else {
      result.push(buildPlainLine(orig as RawLrcLine & { text: string }, pron, trans));
    }
  }

  return result;
}
