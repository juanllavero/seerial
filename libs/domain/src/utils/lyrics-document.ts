/**
 * Editable model of a lyrics file, with its readers and writers (TTML and LRC/ELRC).
 *
 * The server reads lyrics with regular expressions that expect a particular shape (flat timed
 * `<span>`s, `x-bg` containers, `<transliterations>` in the head), so everything written here keeps
 * to that shape. Whatever the editor does not model (e.g. extra metadata) is not kept in the file;
 * the server keeps the previous version as `.bak`.
 */

export type LyricsTiming = 'None' | 'Line' | 'Word';

/** A piece of text with its own timing: a syllable, or a word. A trailing space ends a word. */
export interface DocSyllable {
  text: string;
  start: number | null;
  end: number | null;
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

export function serializeTtml(doc: LyricsDoc): string {
  const lines = withCarriedStarts(doc.lines.filter((l) => lineText(l).trim() || l.background.length));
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
          const spans = pron.syllables?.length ? spansXml(pron.syllables) : '';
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
      const bg = spansXml(line.background);
      if (bg) inner += ` <span ttm:role="x-bg">${bg}</span>`;
    } else {
      inner = escapeXml(lineText(line));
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

/** Reads an LRC or ELRC file. Blank timed lines (`[00:10.00]`) are kept as empty lines. */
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

  doc.timing = anyWords ? 'Word' : doc.lines.length ? 'Line' : 'None';
  return doc;
}

export function serializeLrc(doc: LyricsDoc): string {
  const out: string[] = [];
  const all = withCarriedStarts(doc.lines);
  all.forEach((line, index) => {
    const start = line.start;
    if (start === null) {
      if (lineText(line).trim()) out.push(lineText(line));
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
      out.push(`[${formatLrcTime(start)}]${lineText(line)}`);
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

/** Reads the `/`-separated text back. Pieces keep their timing when their text is unchanged. */
export function editableToSyllables(editable: string, previous: DocSyllable[] = []): DocSyllable[] {
  const texts: string[] = [];
  for (const word of editable.trim().split(/\s+/).filter(Boolean)) {
    const parts = word.split('/').filter(Boolean);
    parts.forEach((p, i) => texts.push(i === parts.length - 1 ? `${p} ` : p));
  }
  if (texts.length) texts[texts.length - 1] = texts[texts.length - 1].trimEnd();
  return texts.map((text, i) => {
    const old = previous[i];
    return old && old.text === text
      ? old
      : {
          text,
          start: old && texts.length === previous.length ? old.start : null,
          end: old && texts.length === previous.length ? old.end : null,
        };
  });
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
  return {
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
  };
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
