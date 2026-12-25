/**
 * Editable model of a lyrics file, with its readers and writers (TTML and LRC/ELRC).
 *
 * The server reads lyrics with regular expressions that expect a particular shape (flat timed
 * `<span>`s, `x-bg` containers, `<transliterations>` in the head), so everything written here keeps
 * to that shape. Whatever the editor does not model (e.g. extra metadata) is not kept in the file;
 * the server keeps the previous version as `.bak`.
 */

import type { LyricsTiming } from '../interfaces/domain-media';
import { alignTransliterationTexts } from './transliteration-alignment';

/** A piece of text with its own timing: a syllable, or a word. A trailing space ends a word. */
export interface DocSyllable {
  text: string;
  start: number | null;
  end: number | null;
  /** What this syllable reads like in the transliteration (without its trailing space) */
  pron?: string;
  /** Its times were worked out from its neighbours when the text changed, not marked by hand */
  estimated?: boolean;
}

export interface DocPronunciation {
  text: string;
  /** Timed pieces read from the file; dropped as soon as the text is edited. */
  syllables?: DocSyllable[];
}

export interface DocLine {
  id: string;
  agent: 'v1' | 'v2';
  /** Text of the line when it has no syllables (line-synced or unsynced) */
  text: string;
  /** Syllables of the line; empty when the line is not synced by syllable */
  syllables: DocSyllable[];
  background: DocSyllable[];
  start: number | null;
  end: number | null;
  pronunciation?: DocPronunciation;
}

export interface LyricsDoc {
  timing: LyricsTiming;
  language: string;
  pronunciationLanguage: string;
  songwriters: string[];
  agentNames: Partial<Record<'v1' | 'v2', string>>;
  lines: DocLine[];
}

// ─── Small helpers ──────────────────────────────────────────────────────────────────────────────

/** Time at which a syllable-less line is considered over when nothing says it (seconds) */
export const MIN_LINE_DURATION_S = 2;
export const MAX_LINE_DURATION_S = 8;
const SECONDS_PER_CHARACTER = 0.15;

export function lineText(line: DocLine): string {
  return line.syllables.length > 0
    ? line.syllables
        .map((s) => s.text)
        .join('')
        .trim()
    : line.text;
}

/** The line as plain text: what is sung, and its background voices in parentheses */
export function plainLineText(line: DocLine): string {
  const main = lineText(line);
  if (line.background.length === 0) return main;
  const bg = line.background
    .map((s) => s.text)
    .join('')
    .trim();
  return `${main} ${bg.startsWith('(') ? bg : `(${bg})`}`.trim();
}

export function isSyllableLine(line: DocLine): boolean {
  return line.syllables.length > 0;
}

/** A line whose every syllable has its time. One that is half done is written as a plain line. */
export function isFullySynced(line: DocLine): boolean {
  return (
    isSyllableLine(line) && line.syllables.every((s) => s.start !== null && s.end !== null)
  );
}

/**
 * The lines in order, each with a start: one without a time takes the end of the one before it, so
 * a half-synced song keeps all its text and its order when written.
 */
function withCarriedStarts(lines: DocLine[]): DocLine[] {
  const anyTimed = lines.some((l) => l.start !== null);
  if (!anyTimed) return lines;
  let carry = 0;
  return lines.map((line, index) => {
    const start = line.start ?? carry;
    const end = resolveLineEnd(lines, index);
    carry = Math.max(carry, end ?? start, start);
    return line.start === null ? { ...line, start, end: line.end ?? null } : line;
  });
}

export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function emptyDoc(): LyricsDoc {
  return {
    timing: 'None',
    language: '',
    pronunciationLanguage: '',
    songwriters: [],
    agentNames: {},
    lines: [],
  };
}

function newLine(index: number, partial: Partial<DocLine> = {}): DocLine {
  return {
    id: `L${index + 1}`,
    agent: 'v1',
    text: '',
    syllables: [],
    background: [],
    start: null,
    end: null,
    ...partial,
  };
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(text: string): string {
  return escapeXml(text).replace(/"/g, '&quot;');
}

function decodeXml(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag);
  return m?.[1] ?? m?.[2];
}

const METRIC: Record<string, number> = { ms: 0.001, s: 1, m: 60, h: 3600 };

function parseTtmlTime(t: string): number {
  const value = t.trim();
  const metric = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(value);
  if (metric) return parseFloat(metric[1]) * METRIC[metric[2]];
  const parts = value.split(':');
  if (parts.length === 1) return parseFloat(parts[0]);
  if (parts.length === 2) return parseInt(parts[0], 10) * 60 + parseFloat(parts[1]);
  return parseInt(parts[0], 10) * 3600 + parseInt(parts[1], 10) * 60 + parseFloat(parts[2]);
}

/** `1:05.250`, or `5.250` under a minute */
export function formatTtmlTime(seconds: number): string {
  const total = Math.max(0, round3(seconds));
  const minutes = Math.floor(total / 60);
  const rest = (total - minutes * 60).toFixed(3);
  if (minutes === 0) return rest;
  return `${minutes}:${rest.padStart(6, '0')}`;
}

/** `01:05.25` */
export function formatLrcTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds * 100) / 100);
  const minutes = Math.floor(total / 60);
  const rest = (total - minutes * 60).toFixed(2);
  return `${String(minutes).padStart(2, '0')}:${rest.padStart(5, '0')}`;
}

/** `1:05` for showing to people */
export function formatClock(seconds: number): string {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const rest = (total - minutes * 60).toFixed(1);
  return `${minutes}:${rest.padStart(4, '0')}`;
}

function parseLrcTime(t: string): number {
  const i = t.indexOf(':');
  return parseInt(t.slice(0, i), 10) * 60 + parseFloat(t.slice(i + 1));
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

// ─── TTML: reading ──────────────────────────────────────────────────────────────────────────────

function parseSpans(content: string): { words: DocSyllable[]; background: DocSyllable[] } {
  const background: DocSyllable[] = [];
  const BG_RE =
    /<span\b([^>]*ttm:role="x-bg"[^>]*)(?<!\/)>((?:\s*<span\b[^>]*>[^<]*<\/span>|\s*<span\b[^>]*\/>)*\s*)<\/span>/g;
  const cleaned = content.replace(BG_RE, (_full, _attrs, inner: string) => {
    background.push(...simpleSpans(inner));
    return '';
  });
  return { words: simpleSpans(cleaned), background };
}

function simpleSpans(content: string): DocSyllable[] {
  const out: DocSyllable[] = [];
  for (const m of content.matchAll(/<span\b([^>]*?)(?:\/>|>([\s\S]*?)<\/span>)([^<]*)/g)) {
    const inner = decodeXml((m[2] ?? '').replace(/\s+/g, ' ').trim());
    if (!inner) continue;
    const begin = attr(m[1], 'begin');
    const end = attr(m[1], 'end');
    if (!begin || !end) continue;
    out.push({
      text: inner + (/\s/.test(m[3]) ? ' ' : ''),
      start: parseTtmlTime(begin),
      end: parseTtmlTime(end),
    });
  }
  return out;
}

function plainOf(inner: string): string {
  return decodeXml(
    inner
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

export function parseTtmlDoc(source: string): LyricsDoc {
  const content = stripBom(source).replace(/\\"/g, '"');
  const doc = emptyDoc();

  const root = /<tt\b([^>]*)>/.exec(content)?.[1] ?? '';
  const timing = attr(root, 'itunes:timing');
  doc.language = attr(root, 'xml:lang') ?? '';

  for (const m of content.matchAll(/<ttm:agent\b([^>]*?)(?:\/>|>([\s\S]*?)<\/ttm:agent>)/g)) {
    const id = attr(m[1], 'xml:id');
    const name = /<ttm:name\b[^>]*>([\s\S]*?)<\/ttm:name>/.exec(m[2] ?? '')?.[1];
    if (id === 'v1' || id === 'v2') {
      if (name) doc.agentNames[id] = decodeXml(name);
    }
  }
  for (const m of content.matchAll(/<songwriter>([\s\S]*?)<\/songwriter>/g)) {
    doc.songwriters.push(decodeXml(m[1]));
  }

  // Transliteration (the first block)
  const pronById = new Map<string, DocPronunciation>();
  const pronOrdered: (DocPronunciation | undefined)[] = [];
  const trans = /<transliteration\b([^>]*)>([\s\S]*?)<\/transliteration>/.exec(content);
  if (trans) {
    doc.pronunciationLanguage = attr(trans[1], 'xml:lang') ?? '';
    for (const m of trans[2].matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)) {
      const ref = attr(m[1], 'for');
      const { words } = parseSpans(m[2]);
      const text = words.length
        ? words
            .map((w) => w.text)
            .join('')
            .trim()
        : plainOf(m[2]);
      const pron = text ? { text, ...(words.length ? { syllables: words } : {}) } : undefined;
      pronOrdered.push(pron);
      if (ref && pron) pronById.set(ref, pron);
    }
  }

  const body = /<body\b[^>]*>([\s\S]*?)<\/body>/.exec(content)?.[1] ?? '';
  const synced = /<p\b[^>]*\sbegin="/.test(body);

  for (const m of body.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) {
    const index = doc.lines.length;
    const agent = (attr(m[1], 'ttm:agent') ?? 'v1') === 'v1' ? 'v1' : 'v2';
    const id = attr(m[1], 'itunes:key') ?? `L${index + 1}`;

    if (!synced) {
      const text = plainOf(m[2]);
      if (text) doc.lines.push(newLine(index, { id, agent, text }));
      continue;
    }

    const begin = attr(m[1], 'begin');
    if (!begin) continue;
    const start = parseTtmlTime(begin);
    const end = attr(m[1], 'end') ? parseTtmlTime(attr(m[1], 'end') as string) : start;
    const { words, background } = parseSpans(m[2]);
    doc.lines.push(
      newLine(index, {
        id,
        agent,
        start,
        end,
        syllables: words,
        background,
        text: words.length ? '' : plainOf(m[2]),
      }),
    );
  }

  // Some files number the transliteration differently from the body: pair them in file order
  const matched = doc.lines.filter((l) => pronById.has(l.id)).length;
  const byOrder = matched === 0 && pronOrdered.length === doc.lines.length;
  doc.lines.forEach((line, i) => {
    const pron = byOrder ? pronOrdered[i] : pronById.get(line.id);
    if (pron && pron.text.trim().toLowerCase() !== lineText(line).trim().toLowerCase()) {
      line.pronunciation = pron;
    }
  });
  doc.lines = doc.lines.map(attachPronunciation);

  doc.timing =
    timing === 'Word' || timing === 'Line' || timing === 'None'
      ? timing
      : synced
        ? doc.lines.some(isSyllableLine)
          ? 'Word'
          : 'Line'
        : 'None';

  return doc;
}

// ─── TTML: writing ──────────────────────────────────────────────────────────────────────────────

function spanXml(s: DocSyllable): string {
  const inner = escapeXml(s.text.trim());
  const space = /\s$/.test(s.text) ? ' ' : '';
  if (s.start === null || s.end === null) return `${escapeXml(s.text)}`;
  return `<span begin="${formatTtmlTime(s.start)}" end="${formatTtmlTime(s.end)}">${inner}</span>${space}`;
}

function spansXml(list: DocSyllable[]): string {
  return list
    .filter((s) => s.start !== null && s.end !== null && s.text.trim())
    .map(spanXml)
    .join('');
}

/** The timing the file declares: by syllable if any line has them, by line if any is timed */
export function effectiveTiming(doc: LyricsDoc): LyricsTiming {
  const lines = doc.lines.filter((l) => lineText(l).trim());
  if (lines.some((l) => isSyllableLine(l) && l.syllables.some((s) => s.start !== null))) {
    return 'Word';
  }
  if (lines.some((l) => l.start !== null)) return 'Line';
  return 'None';
}

/** Fills the end that is missing of every line from the next one, or an estimate */
export function resolveLineEnd(lines: DocLine[], index: number): number | null {
  const line = lines[index];
  if (line.end !== null && line.end > (line.start ?? 0)) return line.end;
  if (line.start === null) return null;
  const last = line.syllables.at(-1)?.end;
  if (last !== null && last !== undefined) return last;
  const nextStart = lines.slice(index + 1).find((l) => l.start !== null)?.start;
  const estimate =
    line.start +
    Math.min(
      MAX_LINE_DURATION_S,
      Math.max(MIN_LINE_DURATION_S, lineText(line).length * SECONDS_PER_CHARACTER),
    );
  return nextStart !== undefined && nextStart !== null ? Math.min(nextStart, estimate) : estimate;
}

/** How long the last syllable lasts when its end was never marked */
const OPEN_END_S = 0.6;

function closeList(list: DocSyllable[], limit: number): DocSyllable[] {
  if (list.some((s) => s.start === null) || list.every((s) => s.end !== null)) return list;
  return list.map((s, i) => {
    if (s.end !== null) return s;
    const start = s.start as number;
    const next = list[i + 1]?.start ?? (limit > start ? limit : Number.POSITIVE_INFINITY);
    return { ...s, end: round3(list[i + 1] ? next : Math.min(next, start + OPEN_END_S)) };
  });
}

/**
 * Lines whose syllables all have a start but one is still waiting for its end (the sync stopped
 * right there): the end is estimated, so the line is not written as if it had no syllables.
 */
export function closeOpenEnds(lines: DocLine[]): DocLine[] {
  return lines.map((line, index) => {
    const limit =
      lines.slice(index + 1).find((l) => l.start !== null)?.start ?? Number.POSITIVE_INFINITY;
    const syllables = closeList(line.syllables, limit);
    const background = closeList(line.background, Number.POSITIVE_INFINITY);
    if (syllables === line.syllables && background === line.background) return line;
    return fitLineToSyllables({ ...line, syllables, background });
  });
}

export function serializeTtml(source: LyricsDoc): string {
  // The ids of the editor are only for itself: in the file they follow the order of the lines
  const doc = renumberLines({
    ...source,
    lines: source.lines.filter((l) => lineText(l).trim() || l.background.length),
  });
  const lines = withCarriedStarts(closeOpenEnds(doc.lines));
  const timing = effectiveTiming({ ...doc, lines });
  const hasV2 = lines.some((l) => l.agent === 'v2');

  const agent = (id: 'v1' | 'v2') => {
    const name = doc.agentNames[id];
    return name
      ? `<ttm:agent type="person" xml:id="${id}"><ttm:name type="full">${escapeXml(name)}</ttm:name></ttm:agent>`
      : `<ttm:agent type="person" xml:id="${id}"/>`;
  };

  const pronLines = lines.map((l, i) => ({ l, i })).filter(({ l }) => l.pronunciation?.text.trim());

  const pronXml = pronLines.length
    ? `<transliterations><transliteration xml:lang="${escapeAttr(doc.pronunciationLanguage || `${doc.language.split('-')[0] || 'und'}-Latn`)}">${pronLines
        .map(({ l }) => {
          const pron = l.pronunciation as DocPronunciation;
          const spans = isFullySynced(l) && hasPieces(l) ? pieceSpansXml(l) : '';
          return `<text for="${escapeAttr(l.id)}">${spans || escapeXml(pron.text.trim())}</text>`;
        })
        .join('')}</transliteration></transliterations>`
    : '';

  const songwriters = doc.songwriters.length
    ? `<songwriters>${doc.songwriters.map((w) => `<songwriter>${escapeXml(w)}</songwriter>`).join('')}</songwriters>`
    : '';

  const head =
    `<head><metadata>${agent('v1')}${hasV2 ? agent('v2') : ''}` +
    `<iTunesMetadata xmlns="http://music.apple.com/lyric-ttml-internal"><translations/>${songwriters}${pronXml}</iTunesMetadata>` +
    '</metadata></head>';

  const paragraphs = lines.map((line, index) => {
    const start = line.start;
    const end = resolveLineEnd(lines, index);
    const attrs =
      timing === 'None'
        ? `itunes:key="${escapeAttr(line.id)}" ttm:agent="${line.agent}"`
        : `begin="${formatTtmlTime(start ?? 0)}" end="${formatTtmlTime(end ?? start ?? 0)}" itunes:key="${escapeAttr(line.id)}" ttm:agent="${line.agent}"`;

    let inner: string;
    if (timing === 'Word' && isFullySynced(line)) {
      inner = spansXml(line.syllables);
      const bg = spansXml(timedBackground(line, end));
      if (bg) inner += ` <span ttm:role="x-bg">${bg}</span>`;
    } else {
      inner = escapeXml(plainLineText(line));
    }
    return `<p ${attrs}>${inner}</p>`;
  });

  const first = lines.find((l) => l.start !== null)?.start ?? 0;
  const lastIndex = lines.length - 1;
  const last = lastIndex >= 0 ? (resolveLineEnd(lines, lastIndex) ?? 0) : 0;
  const bodyDiv =
    timing === 'None'
      ? `<div>${paragraphs.join('')}</div>`
      : `<div begin="${formatTtmlTime(first)}" end="${formatTtmlTime(last)}">${paragraphs.join('')}</div>`;

  return (
    '<tt xmlns="http://www.w3.org/ns/ttml" xmlns:itunes="http://music.apple.com/lyric-ttml-internal" ' +
    `xmlns:ttm="http://www.w3.org/ns/ttml#metadata" itunes:timing="${timing}"` +
    `${doc.language ? ` xml:lang="${escapeAttr(doc.language)}"` : ''}>` +
    `${head}<body dur="${formatTtmlTime(last)}">${bodyDiv}</body></tt>`
  );
}

// ─── LRC / ELRC ─────────────────────────────────────────────────────────────────────────────────

const LRC_LINE_RE = /^\[(\d+:\d+\.\d+)\](.*)/;
const ELRC_TOKEN_RE = /<(\d+:\d+\.\d+)>([^<]*)/g;
/** `[ar:Artist]`, `[offset:0]`… */
const LRC_TAG_RE = /^\s*\[[a-z#]+:[^\]]*\]\s*$/i;

/**
 * Reads an LRC or ELRC file. Blank timed lines (`[00:10.00]`) are kept as empty lines. A file
 * without a single time is plain text: its lines are waiting to be synced.
 */
export function parseLrcDoc(source: string): LyricsDoc {
  const doc = emptyDoc();
  let anyWords = false;

  for (const raw of stripBom(source).split(/\r?\n/)) {
    const m = LRC_LINE_RE.exec(raw);
    if (!m) continue;
    const start = parseLrcTime(m[1]);
    const rest = m[2];
    const index = doc.lines.length;

    if (/<\d+:\d+\.\d+>/.test(rest)) {
      const tokens = [...rest.matchAll(ELRC_TOKEN_RE)].map((t) => ({
        time: parseLrcTime(t[1]),
        text: t[2].trimStart(),
      }));
      const syllables: DocSyllable[] = [];
      tokens.forEach((token, i) => {
        if (!token.text) return;
        syllables.push({
          text: token.text,
          start: token.time,
          end: tokens[i + 1]?.time ?? token.time + 0.5,
        });
      });
      if (syllables.length) {
        anyWords = true;
        doc.lines.push(newLine(index, { start, end: syllables.at(-1)?.end ?? null, syllables }));
        continue;
      }
    }
    doc.lines.push(newLine(index, { start, text: rest.trim() }));
  }

  if (doc.lines.length === 0) {
    return docFromPlainText(
      stripBom(source)
        .split(/\r?\n/)
        .filter((raw) => !LRC_TAG_RE.test(raw))
        .join('\n'),
    );
  }

  doc.timing = anyWords ? 'Word' : 'Line';
  return doc;
}

/**
 * How a lyrics file is synced, without reading it whole into a document: by word or syllable, by
 * line, or not at all. Null when it has no lyrics. A file that is only synced by word here and
 * there (work in progress) counts for what most of its lines are.
 */
export function detectLyricsTiming(source: string, format: 'ttml' | 'lrc'): LyricsTiming | null {
  let total = 0;
  let timed = 0;
  let words = 0;

  if (format === 'ttml') {
    const body = /<body\b[^>]*>([\s\S]*?)<\/body>/.exec(source)?.[1] ?? '';
    for (const m of body.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)) {
      if (!plainOf(m[2])) continue;
      total++;
      if (/\sbegin\s*=/.test(m[1])) timed++;
      if (/<span\b[^>]*\sbegin\s*=/.test(m[2])) words++;
    }
  } else {
    for (const raw of stripBom(source).split(/\r?\n/)) {
      const m = LRC_LINE_RE.exec(raw);
      const text = (m ? m[2] : raw).replace(/<\d+:\d+\.\d+>/g, '').trim();
      if (!text || (!m && LRC_TAG_RE.test(raw))) continue;
      total++;
      if (m) timed++;
      if (m && /<\d+:\d+\.\d+>/.test(m[2])) words++;
    }
  }

  if (total === 0) return null;
  if (words > 0 && words * 2 >= total) return 'Word';
  return timed > 0 ? 'Line' : 'None';
}

export function serializeLrc(doc: LyricsDoc): string {
  const out: string[] = [];
  const all = withCarriedStarts(closeOpenEnds(doc.lines));
  all.forEach((line, index) => {
    const start = line.start;
    if (start === null) {
      if (lineText(line).trim()) out.push(plainLineText(line));
      return;
    }
    if (isFullySynced(line)) {
      const parts = line.syllables
        .filter((s) => s.start !== null)
        .map((s) => `<${formatLrcTime(s.start as number)}>${s.text}`);
      const end = line.syllables.at(-1)?.end ?? resolveLineEnd(all, index);
      const trailing = end !== null && end !== undefined ? `<${formatLrcTime(end)}>` : '';
      out.push(`[${formatLrcTime(start)}]${parts.join('')}${trailing}`);
    } else {
      out.push(`[${formatLrcTime(start)}]${plainLineText(line)}`);
    }
  });
  return `${out.join('\n')}\n`;
}

// ─── Translations (LRC, one entry per non-blank line of the original) ──────────────────────────

/** Lines of the original that a translation has to follow, in order */
export function translatableLines(doc: LyricsDoc): DocLine[] {
  return doc.lines.filter((l) => lineText(l).trim());
}

/** Texts of a translation LRC (or plain text), one per non-blank line */
export function parseTranslationTexts(source: string): string[] {
  const text = stripBom(source);
  const timed = text
    .split(/\r?\n/)
    .map((raw) => LRC_LINE_RE.exec(raw))
    .filter((m): m is RegExpExecArray => !!m);
  if (timed.length === 0) {
    return text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return timed.map((m) => m[2].trim()).filter(Boolean);
}

export const EMPTY_TRANSLATION_PLACEHOLDER = '♪';

/**
 * LRC of a translation. The server pairs translations with the lines of the original by position,
 * so a line without translation must still take its place.
 */
export function serializeTranslation(original: LyricsDoc, texts: string[]): string {
  return `${translatableLines({ ...original, lines: withCarriedStarts(original.lines) })
    .map((line, i) => {
      const t = texts[i]?.trim() || EMPTY_TRANSLATION_PLACEHOLDER;
      return `[${formatLrcTime(line.start ?? 0)}]${t}`;
    })
    .join('\n')}\n`;
}

// ─── Creating ───────────────────────────────────────────────────────────────────────────────────

/** An unsynced doc from text: one line per text line (blank lines are dropped) */
export function docFromPlainText(text: string, language = ''): LyricsDoc {
  const doc = emptyDoc();
  doc.language = language;
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((l, i) => doc.lines.push(newLine(i, { text: l })));
  return doc;
}

export function renumberLines(doc: LyricsDoc): LyricsDoc {
  return { ...doc, lines: doc.lines.map((line, i) => ({ ...line, id: `L${i + 1}` })) };
}

// ─── Syllables ──────────────────────────────────────────────────────────────────────────────────

const SMALL_KANA = /[ゃゅょぁぃぅぇぉっゎャュョァィゥェォッヮー々ゞヽヾ゛゜]/;
const CJK_OR_KANA = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uff66-\uff9f]/;

/**
 * Splits a text into the pieces a singer holds one note for. Spaces end a piece: "ha na" gives
 * "ha " + "na". Japanese goes character by character (small kana stay with the one before),
 * Latin words stay whole (split them with `/` when editing).
 */
export function splitTextIntoSyllables(text: string): string[] {
  const out: string[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const parts: string[] = [];
    for (const piece of word.split('/')) {
      if (!piece) continue;
      if (CJK_OR_KANA.test(piece)) {
        for (const ch of Array.from(piece)) {
          if (parts.length && SMALL_KANA.test(ch) && !word.includes('/'))
            parts[parts.length - 1] += ch;
          else parts.push(ch);
        }
      } else {
        parts.push(piece);
      }
    }
    parts.forEach((p, i) => out.push(i === parts.length - 1 ? `${p} ` : p));
  }
  if (out.length) out[out.length - 1] = out[out.length - 1].trimEnd();
  return out;
}

/** Text with `/` between syllables, to edit them (a space where a word ends) */
export function syllablesToEditable(line: DocLine): string {
  const pieces = isSyllableLine(line)
    ? line.syllables.map((s) => s.text)
    : splitTextIntoSyllables(lineText(line));
  return pieces
    .map((text, i) => {
      const isLast = i === pieces.length - 1;
      if (isLast) return text.trim();
      return /\s$/.test(text) ? `${text.trim()} ` : `${text}/`;
    })
    .join('');
}

/** Pairs of positions of the longest run of pieces that both lists share, in order */
function matchPieces(before: string[], after: string[]): [number, number][] {
  const table = Array.from({ length: before.length + 1 }, () =>
    new Array<number>(after.length + 1).fill(0),
  );
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      table[i][j] =
        before[i] === after[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < before.length && j < after.length) {
    if (before[i] === after[j]) pairs.push([i++, j++]);
    else if (table[i + 1][j] >= table[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

const isTimed = (s: DocSyllable | undefined): s is DocSyllable & { start: number; end: number } =>
  !!s && s.start !== null && s.end !== null;

/** Shares a stretch of time among some pieces, longer ones getting more of it */
function spreadPieces(texts: string[], start: number, end: number): DocSyllable[] {
  const weights = texts.map((t) => Math.max(1, Array.from(t.trim()).length));
  const total = weights.reduce((sum, w) => sum + w, 0);
  let passed = 0;
  return texts.map((text, i) => {
    const from = start + ((end - start) * passed) / total;
    passed += weights[i];
    const to = start + ((end - start) * passed) / total;
    return { text, start: round3(from), end: round3(to), estimated: true };
  });
}

/**
 * The pieces of a line after its text was edited, disturbing as few times as possible: what did
 * not change keeps its times, a corrected piece keeps the times of the one it replaces, and pieces
 * that were cut, merged or added share the time of what was there (marked as `estimated`). Pieces
 * with nothing around to lean on are left waiting for their time.
 */
export function retimePieces(texts: string[], previous: DocSyllable[]): DocSyllable[] {
  const pairs = matchPieces(
    previous.map((s) => s.text.trim()),
    texts.map((t) => t.trim()),
  );
  const out: DocSyllable[] = [];
  let oldAt = 0;
  let newAt = 0;

  for (const [oldNext, newNext] of [...pairs, [previous.length, texts.length] as const]) {
    const gone = previous.slice(oldAt, oldNext);
    const added = texts.slice(newAt, newNext);
    const next: DocSyllable | undefined = previous[oldNext];
    let kept: DocSyllable | null = next ? { ...next, text: texts[newNext] } : null;

    if (added.length > 0) {
      const last = out.at(-1);
      if (gone.length === added.length) {
        out.push(...gone.map((s, i) => ({ ...s, text: added[i] })));
      } else if (gone.length > 0 && gone.every(isTimed)) {
        out.push(...spreadPieces(added, gone[0].start as number, gone.at(-1)?.end as number));
      } else if (gone.length === 0 && isTimed(last) && (!next || isTimed(next))) {
        const shared = spreadPieces([last.text, ...added], last.start, last.end);
        out[out.length - 1] = { ...last, ...shared[0] };
        out.push(...shared.slice(1));
      } else if (gone.length === 0 && !last && isTimed(next)) {
        const shared = spreadPieces([...added, next.text], next.start, next.end);
        kept = { ...next, ...shared[added.length], text: texts[newNext] };
        out.push(...shared.slice(0, -1));
      } else {
        out.push(...added.map((text) => ({ text, start: null, end: null })));
      }
    }
    if (kept) out.push(kept);
    oldAt = oldNext + 1;
    newAt = newNext + 1;
  }
  return out;
}

/** Reads the `/`-separated text back. The times that still fit are kept (see `retimePieces`). */
export function editableToSyllables(editable: string, previous: DocSyllable[] = []): DocSyllable[] {
  const texts: string[] = [];
  for (const word of editable.trim().split(/\s+/).filter(Boolean)) {
    const parts = word.split('/').filter(Boolean);
    parts.forEach((p, i) => texts.push(i === parts.length - 1 ? `${p} ` : p));
  }
  if (texts.length) texts[texts.length - 1] = texts[texts.length - 1].trimEnd();
  return retimePieces(texts, previous);
}

/** The pieces of a new text, cutting the words that were already there as they were cut */
function splitLike(text: string, previous: DocSyllable[]): string[] {
  const cuts = new Map<string, string[]>();
  let word: string[] = [];
  previous.forEach((s, i) => {
    word.push(s.text.trim());
    if (/\s$/.test(s.text) || i === previous.length - 1) {
      cuts.set(word.join(''), word);
      word = [];
    }
  });
  const out = text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((w) => {
      const pieces = cuts.get(w) ?? splitTextIntoSyllables(w);
      return pieces.map((p, i) => (i === pieces.length - 1 ? `${p.trim()} ` : p));
    });
  if (out.length) out[out.length - 1] = out[out.length - 1].trimEnd();
  return out;
}

/** A syllable line from the text of the line, with every piece waiting to be timed */
export function toSyllableLine(line: DocLine): DocLine {
  if (isSyllableLine(line)) return line;
  const pieces = splitTextIntoSyllables(line.text);
  if (pieces.length === 0) return line;
  const end =
    line.end !== null && line.start !== null && line.end > line.start
      ? line.end
      : line.start === null
        ? null
        : line.start +
          Math.min(
            MAX_LINE_DURATION_S,
            Math.max(MIN_LINE_DURATION_S, line.text.length * SECONDS_PER_CHARACTER),
          );
  const hasTime = line.start !== null && end !== null;
  return alignLinePronunciation({
    ...line,
    text: '',
    syllables: pieces.map((text, i) => {
      // A synced line spreads its pieces evenly until they are timed by hand
      if (!hasTime) return { text, start: null, end: null };
      const span = ((end as number) - (line.start as number)) / pieces.length;
      return {
        text,
        start: round3((line.start as number) + span * i),
        end: round3((line.start as number) + span * (i + 1)),
      };
    }),
  });
}

/** Back to a line without syllables, keeping the start and end of the line */
export function toPlainLine(line: DocLine): DocLine {
  if (!isSyllableLine(line)) return line;
  return {
    ...line,
    text: lineText(line),
    syllables: [],
    background: [],
    start: line.start ?? line.syllables[0]?.start ?? null,
    end: line.end ?? line.syllables.at(-1)?.end ?? null,
  };
}

/** Keeps the start and end of the line in line with its syllables */
export function fitLineToSyllables(line: DocLine): DocLine {
  if (!isSyllableLine(line)) return line;
  const starts = line.syllables.map((s) => s.start).filter((v): v is number => v !== null);
  const ends = line.syllables.map((s) => s.end).filter((v): v is number => v !== null);
  if (starts.length === 0) return line;
  return { ...line, start: Math.min(...starts), end: Math.max(...ends, ...starts) };
}

/** Number of lines with a start time */
export function countSynced(doc: LyricsDoc): { total: number; synced: number; syllables: number } {
  const lines = doc.lines.filter((l) => lineText(l).trim());
  return {
    total: lines.length,
    synced: lines.filter((l) => l.start !== null).length,
    syllables: lines.filter((l) => isSyllableLine(l) && l.syllables.every((s) => s.start !== null))
      .length,
  };
}

// ─── Moving everything ──────────────────────────────────────────────────────────────────────────

/** The earliest time of the lyrics, or null when nothing is timed */
export function firstTime(doc: LyricsDoc): number | null {
  const times = doc.lines.flatMap((l) => [
    l.start,
    ...l.syllables.map((s) => s.start),
    ...l.background.map((s) => s.start),
    ...(l.pronunciation?.syllables ?? []).map((s) => s.start),
  ]);
  const valid = times.filter((v): v is number => v !== null);
  return valid.length ? Math.min(...valid) : null;
}

/**
 * Moves every time of the lyrics (lines, syllables, voices in the background, timed pronunciation)
 * by `delta` seconds, forward or back. It never goes before 0: a shift that would is shortened.
 * Returns the doc and the shift that was really applied.
 */
export function shiftDoc(doc: LyricsDoc, delta: number): { doc: LyricsDoc; applied: number } {
  const first = firstTime(doc);
  if (first === null) return { doc, applied: 0 };
  const applied = round3(Math.max(delta, -first));
  if (applied === 0) return { doc, applied: 0 };

  const move = (value: number | null) => (value === null ? null : round3(value + applied));
  const moveAll = (list: DocSyllable[]) =>
    list.map((s) => ({ ...s, start: move(s.start), end: move(s.end) }));

  return {
    applied,
    doc: {
      ...doc,
      lines: doc.lines.map((line) => ({
        ...line,
        start: move(line.start),
        end: move(line.end),
        syllables: moveAll(line.syllables),
        background: moveAll(line.background),
        pronunciation: line.pronunciation
          ? {
              ...line.pronunciation,
              ...(line.pronunciation.syllables
                ? { syllables: moveAll(line.pronunciation.syllables) }
                : {}),
            }
          : undefined,
      })),
    },
  };
}

// ─── Pronunciation, piece by piece ──────────────────────────────────────────────────────────────

/** Does any syllable of the line carry its piece of the transliteration? */
export function hasPieces(line: DocLine): boolean {
  return line.syllables.some((s) => !!s.pron?.trim());
}

/** The transliteration of the line, put back together from its pieces */
export function pronTextFromPieces(line: DocLine): string {
  return line.syllables
    .map((s) => (s.pron?.trim() ?? '') + (/\s$/.test(s.text) && s.pron?.trim() ? ' ' : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function pieceSpansXml(line: DocLine): string {
  return line.syllables
    .filter((s) => s.pron?.trim() && s.start !== null && s.end !== null)
    .map(
      (s) =>
        `<span begin="${formatTtmlTime(s.start as number)}" end="${formatTtmlTime(s.end as number)}">${escapeXml((s.pron as string).trim())}</span>${/\s$/.test(s.text) ? ' ' : ''}`,
    )
    .join('');
}

function withoutPieces(line: DocLine): DocLine {
  if (!hasPieces(line)) return line;
  return { ...line, syllables: line.syllables.map(({ pron: _pron, ...rest }) => rest) };
}

/**
 * Cuts the transliteration of a syllable line among its syllables, deciding which symbol each
 * piece belongs to (kana are anchors; kanji take the stretch between them). A line it cannot cut
 * with confidence keeps its transliteration as plain text.
 */
export function alignLinePronunciation(line: DocLine): DocLine {
  const text = line.pronunciation?.text.trim();
  if (!text || !isSyllableLine(line)) return line;

  const pieces = alignTransliterationTexts(
    line.syllables.map((s) => s.text),
    text,
  );
  if (!pieces) return withoutPieces(line);

  const byIndex = new Map(pieces.map((p) => [p.index, p.text.trim()]));
  return {
    ...line,
    syllables: line.syllables.map((s, i) => {
      const { pron: _pron, ...rest } = s;
      const piece = byIndex.get(i);
      return piece ? { ...rest, pron: piece } : rest;
    }),
  };
}

/** Sets the transliteration of a line (a text), cutting it among the syllables if there are any */
export function setLinePronunciation(line: DocLine, text: string): DocLine {
  const clean = text.trim();
  const base = withoutPieces(line);
  if (!clean) return { ...base, pronunciation: undefined };
  return alignLinePronunciation({ ...base, pronunciation: { text: clean } });
}

const PRON_TIME_TOLERANCE_S = 0.06;

/** Pairs the timed pieces read from a file with the syllables that start at the same time */
function attachPronunciation(line: DocLine): DocLine {
  const pron = line.pronunciation;
  if (!pron || !isSyllableLine(line)) return line;

  const spans = pron.syllables ?? [];
  if (spans.length === 0) return alignLinePronunciation(line);

  const taken = new Set<number>();
  const paired = line.syllables.map((syllable) => {
    let best = -1;
    let bestDistance = PRON_TIME_TOLERANCE_S;
    spans.forEach((span, i) => {
      const distance = Math.abs((span.start ?? Number.NaN) - (syllable.start ?? Number.NaN));
      if (!taken.has(i) && distance <= bestDistance) {
        best = i;
        bestDistance = distance;
      }
    });
    if (best < 0) return syllable;
    taken.add(best);
    return { ...syllable, pron: spans[best].text.trim() };
  });

  // Pieces that do not line up with the syllables are better cut again from the whole text
  if (taken.size < Math.min(line.syllables.length, spans.length) * 0.8) {
    return alignLinePronunciation({ ...line, pronunciation: { text: pron.text } });
  }
  return { ...line, syllables: paired, pronunciation: { text: pron.text } };
}

/** Pieces as text, to edit: "sa/yo na/ra" (a slash between syllables, a space between words) */
export function pronPiecesToEditable(line: DocLine): string {
  return line.syllables
    .map((s, i) => {
      const piece = s.pron?.trim() ?? '';
      const isLast = i === line.syllables.length - 1;
      if (isLast) return piece;
      return /\s$/.test(s.text) ? `${piece} ` : `${piece}/`;
    })
    .join('');
}

/** Reads the edited pieces back: one for each syllable, by position */
export function applyPronPiecesEditable(line: DocLine, editable: string): DocLine {
  const tokens = editable
    .split(/[\s/]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const count = line.syllables.length;
  // More pieces than syllables: the last syllable keeps the rest
  const pieces = tokens.slice(0, count);
  if (tokens.length > count && count > 0) pieces[count - 1] = tokens.slice(count - 1).join('');

  const syllables = line.syllables.map((s, i) => {
    const { pron: _pron, ...rest } = s;
    return pieces[i] ? { ...rest, pron: pieces[i] } : rest;
  });
  const next = { ...line, syllables };
  const text = pronTextFromPieces(next);
  return { ...next, pronunciation: text ? { text } : undefined };
}

/** How many pieces the edited text has, against the syllables of the line */
export function countPronPieces(editable: string): number {
  return editable.split(/[\s/]+/).filter(Boolean).length;
}

// ─── Background voices ──────────────────────────────────────────────────────────────────────────

/** The text of the background voices without its parentheses */
export function backgroundText(line: DocLine): string {
  return line.background
    .map((s) => s.text)
    .join('')
    .trim()
    .replace(/^\(\s*/, '')
    .replace(/\s*\)$/, '');
}

export function hasBackground(line: DocLine): boolean {
  return line.background.length > 0;
}

function wrapBackground(pieces: DocSyllable[]): DocSyllable[] {
  if (pieces.length === 0) return pieces;
  const wrapped = pieces.map((s) => ({ ...s }));
  if (!wrapped[0].text.startsWith('(')) wrapped[0].text = `(${wrapped[0].text}`;
  const last = wrapped.length - 1;
  const trimmed = wrapped[last].text.trimEnd();
  if (!trimmed.endsWith(')')) wrapped[last].text = `${trimmed})`;
  return wrapped;
}

/**
 * Background voices that still wait for their times take the time of the line, spread evenly, so
 * their text is not lost when the file is written.
 */
function timedBackground(line: DocLine, lineEnd: number | null): DocSyllable[] {
  const list = line.background;
  if (list.length === 0 || list.every((s) => s.start !== null && s.end !== null)) return list;
  if (line.start === null) return [];
  const end = Math.max(lineEnd ?? line.start + MIN_LINE_DURATION_S, line.start + 0.2);
  const span = (end - line.start) / list.length;
  return list.map((s, i) => {
    const start = s.start ?? round3((line.start as number) + span * i);
    const stop = s.end ?? round3((line.start as number) + span * (i + 1));
    return { ...s, start, end: Math.max(stop, round3(start + 0.05)) };
  });
}

/**
 * Text of a line as it is edited: the sung text, and the background voices in parentheses at the
 * end. With `split`, syllables are separated by slashes.
 */
export function lineEditText(line: DocLine, split: boolean): string {
  const main = split ? syllablesToEditable(line) : lineText(line);
  if (!hasBackground(line)) return main;
  const bg = split
    ? syllablesToEditable({ ...line, syllables: line.background.map((s) => ({ ...s, text: s.text })) })
    : backgroundText(line);
  return `${main} (${split ? bg.replace(/^\(\s*/, '').replace(/\s*\)$/, '') : bg})`;
}

/** The line with other syllables; its transliteration is cut again when they are not as many */
function withEditedSyllables(line: DocLine, syllables: DocSyllable[]): DocLine {
  if (syllables === line.syllables) return line;
  const next = { ...line, text: '', syllables };
  return fitLineToSyllables(
    syllables.length === line.syllables.length
      ? next
      : alignLinePronunciation(withoutPieces(next)),
  );
}

const TRAILING_BACKGROUND = /^(.*?\S)\s*\(([^()]*)\)\s*$/;

/**
 * The line after its text was edited. Parentheses at the end mark background voices. Returns null
 * when the text is empty (the line is deleted). Times that still fit are kept.
 */
export function applyLineEdit(line: DocLine, text: string, split: boolean): DocLine | null {
  const clean = text.trim();
  if (!clean) return null;

  const match = TRAILING_BACKGROUND.exec(clean);
  const mainText = match ? match[1].trim() : clean;
  const bgText = match ? match[2].trim() : '';

  let next: DocLine;
  if (split) {
    const syllables = editableToSyllables(mainText, line.syllables);
    const changed =
      syllables.length !== line.syllables.length ||
      syllables.some((s, i) => s.text !== line.syllables[i]?.text);
    next = withEditedSyllables(line, changed ? syllables : line.syllables);
  } else if (isSyllableLine(line)) {
    next =
      lineText(line) === mainText
        ? line
        : withEditedSyllables(
            line,
            retimePieces(splitLike(mainText, line.syllables), line.syllables),
          );
  } else {
    next = { ...line, text: mainText };
  }

  if (!bgText) return { ...next, background: [] };

  const bare = line.background.map((s) => ({ ...s, text: s.text.replace(/[()]/g, '') }));
  const pieces = split
    ? editableToSyllables(bgText, bare)
    : retimePieces(splitTextIntoSyllables(bgText), bare);
  return { ...next, background: wrapBackground(pieces) };
}
