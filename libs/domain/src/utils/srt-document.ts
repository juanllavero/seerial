/**
 * SubRip (`.srt`) subtitles: reading, writing and the small operations the editor needs.
 * Times are in seconds.
 */

export interface SrtCue {
  start: number;
  end: number;
  /** One or two lines, separated by `\n` */
  text: string;
}

export const MIN_CUE_DURATION_S = 0.8;
export const MAX_CUE_DURATION_S = 7;
const SECONDS_PER_CHARACTER = 0.06;

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/** `01:02:03,456` */
export function formatSrtTime(seconds: number): string {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const ms = totalMs % 1000;
  const totalSeconds = Math.floor(totalMs / 1000);
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  const pad = (n: number, size = 2) => String(n).padStart(size, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

/** `1:02:03.4` for showing to people */
export function formatSrtClock(seconds: number): string {
  const total = Math.max(0, seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total - Math.floor(total / 60) * 60;
  const sec = s.toFixed(1).padStart(4, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

const TIME = String.raw`(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[,.](\d{1,3}))?`;
const TIME_LINE = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}`);

function toSeconds(h: string | undefined, m: string, s: string, ms: string | undefined): number {
  const fraction = ms ? Number(ms.padEnd(3, '0')) / 1000 : 0;
  return Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + fraction;
}

/** Reads the cues of an SRT. Tolerant: BOM, CRLF, missing numbers, dots for commas, extra blanks. */
export function parseSrt(source: string): SrtCue[] {
  const text = (source.charCodeAt(0) === 0xfeff ? source.slice(1) : source).replace(/\r\n?/g, '\n');
  const cues: SrtCue[] = [];

  for (const block of text.split(/\n{2,}/)) {
    const lines = block.split('\n');
    const timeIndex = lines.findIndex((line) => TIME_LINE.test(line));
    if (timeIndex < 0) continue;

    const m = TIME_LINE.exec(lines[timeIndex]);
    if (!m) continue;
    const start = toSeconds(m[1], m[2], m[3], m[4]);
    const end = toSeconds(m[5], m[6], m[7], m[8]);
    const body = lines
      .slice(timeIndex + 1)
      .join('\n')
      .trim();
    cues.push({ start, end: Math.max(end, start), text: body });
  }

  return cues;
}

export function serializeSrt(cues: SrtCue[]): string {
  const sorted = cues
    .map((cue, index) => ({ cue, index }))
    .filter(({ cue }) => cue.text.trim())
    .sort((a, b) => a.cue.start - b.cue.start || a.index - b.index)
    .map(({ cue }) => cue);

  return `${sorted
    .map(
      (cue, i) =>
        `${i + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(Math.max(cue.end, cue.start))}\n${cue.text.trim()}`,
    )
    .join('\n\n')}\n`;
}

/** How long a text is on screen when nothing says it: by its length, within limits */
export function estimateCueDuration(text: string): number {
  return Math.min(
    MAX_CUE_DURATION_S,
    Math.max(MIN_CUE_DURATION_S, text.replace(/\s+/g, ' ').trim().length * SECONDS_PER_CHARACTER),
  );
}

/** The cues in order of appearance */
export function sortCues(cues: SrtCue[]): SrtCue[] {
  return cues
    .map((cue, index) => ({ cue, index }))
    .sort((a, b) => a.cue.start - b.cue.start || a.index - b.index)
    .map(({ cue }) => cue);
}

/** Moves every cue by `delta` seconds, never before 0 (the shift is shortened if it would). */
export function shiftCues(cues: SrtCue[], delta: number): { cues: SrtCue[]; applied: number } {
  if (cues.length === 0) return { cues, applied: 0 };
  const first = Math.min(...cues.map((c) => c.start));
  const applied = round3(Math.max(delta, -first));
  if (applied === 0) return { cues, applied: 0 };
  return {
    applied,
    cues: cues.map((c) => ({ ...c, start: round3(c.start + applied), end: round3(c.end + applied) })),
  };
}

/**
 * Cues that overlap the next one or have no duration: the ones that would show badly. Returns the
 * indexes (in the order given).
 */
export function findCueProblems(cues: SrtCue[]): number[] {
  const problems: number[] = [];
  cues.forEach((cue, i) => {
    const next = cues[i + 1];
    if (cue.end <= cue.start || (next && cue.end > next.start + 0.001)) problems.push(i);
  });
  return problems;
}

// ─── What the editor works on ───────────────────────────────────────────────────────────────────

/** A subtitle in the editor: one that still waits for its time has none */
export interface EditCue {
  text: string;
  start: number | null;
  /** null until it is marked: the subtitle then lasts what its length asks for */
  end: number | null;
}

export function cuesFromSrt(cues: SrtCue[]): EditCue[] {
  return cues.map((c) => ({ text: c.text, start: c.start, end: c.end }));
}

/** Unsynced subtitles from a text: each line is one (blank lines are skipped) */
export function cuesFromText(text: string): EditCue[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ text: line, start: null, end: null }));
}

/** Where a subtitle stops: its end, or what its text asks for, never past the next one */
export function resolveCueEnd(cues: EditCue[], index: number): number | null {
  const cue = cues[index];
  if (cue.start === null) return null;
  if (cue.end !== null && cue.end > cue.start) return cue.end;
  const next = cues.slice(index + 1).find((c) => c.start !== null)?.start;
  const wanted = cue.start + estimateCueDuration(cue.text);
  return next !== undefined && next !== null && next > cue.start + 0.3
    ? Math.min(wanted, next)
    : wanted;
}

/**
 * The cues as an SRT needs them. A subtitle without time takes the place right after the one
 * before it, so its text is not lost; `unsynced` says how many were in that case.
 */
export function cuesToSrt(cues: EditCue[]): { cues: SrtCue[]; unsynced: number } {
  const out: SrtCue[] = [];
  let unsynced = 0;
  let carry = 0;

  cues.forEach((cue, index) => {
    if (!cue.text.trim()) return;
    let start = cue.start;
    if (start === null) {
      unsynced++;
      start = carry + 0.1;
    }
    const end = Math.max(resolveCueEnd([{ ...cue, start }, ...cues.slice(index + 1)], 0) ?? start, start);
    out.push({ start: round3(start), end: round3(end), text: cue.text.trim() });
    carry = Math.max(carry, end);
  });

  return { cues: out, unsynced };
}

export function countUnsyncedCues(cues: EditCue[]): number {
  return cues.filter((c) => c.text.trim() && c.start === null).length;
}

/** The subtitle on screen at a moment, if any */
export function cueAt(cues: EditCue[], time: number): number {
  for (let i = cues.length - 1; i >= 0; i--) {
    const cue = cues[i];
    if (cue.start === null || time < cue.start) continue;
    const end = resolveCueEnd(cues, i);
    if (end !== null && time < end) return i;
  }
  return -1;
}

/** What would make a subtitle hard to read: it covers the next one, or there is no time to read it */
export type CueProblem = 'overlap' | 'fast';

const MAX_CHARACTERS_PER_SECOND = 23;

export function cueProblem(cues: EditCue[], index: number): CueProblem | null {
  const cue = cues[index];
  if (!cue || cue.start === null || cue.end === null) return null;
  const next = cues.slice(index + 1).find((c) => c.start !== null)?.start;
  if (next !== undefined && next !== null && cue.end > next + 0.001) return 'overlap';
  const characters = cue.text.replace(/\s+/g, ' ').trim().length;
  const seconds = cue.end - cue.start;
  return seconds > 0 && characters / seconds > MAX_CHARACTERS_PER_SECOND ? 'fast' : null;
}

/**
 * The times for a new subtitle written at a moment when there is none on screen: from there, for
 * as long as its text asks for, without covering the next one. Null when there is no room.
 */
export function gapAt(cues: EditCue[], index: number, time: number): number | null {
  const previous = index > 0 ? resolveCueEnd(cues, index - 1) : 0;
  const next = cues.slice(index).find((c) => c.start !== null)?.start ?? Number.POSITIVE_INFINITY;
  if (previous === null || time < previous || time > next - 0.3) return null;
  return round3(time);
}

/** Cuts a subtitle in two at a moment: its words are shared out in proportion to the time */
export function cutCue(cues: EditCue[], index: number, time: number): EditCue[] {
  const cue = cues[index];
  const words = cue?.text.split(/\s+/).filter(Boolean) ?? [];
  const end = cue ? resolveCueEnd(cues, index) : null;
  if (!cue || cue.start === null || end === null || words.length < 2) return cues;
  if (time < cue.start + 0.1 || time > end - 0.1) return cues;

  // Two rows are cut between them; anything else, where the moment falls
  const rows = cue.text.split('\n').filter((row) => row.trim());
  let texts: string[];
  if (rows.length === 2) texts = rows;
  else {
    const share = Math.round((words.length * (time - cue.start)) / (end - cue.start));
    const at = Math.min(words.length - 1, Math.max(1, share));
    texts = [words.slice(0, at).join(' '), words.slice(at).join(' ')];
  }
  const next = cues.slice();
  next.splice(
    index,
    1,
    { text: texts[0], start: cue.start, end: round3(time) },
    { text: texts[1], start: round3(time), end: cue.end },
  );
  return next;
}

/** Joins a subtitle with the next one, from the start of the first to the end of the second */
export function joinCues(cues: EditCue[], index: number): EditCue[] {
  const cue = cues[index];
  const other = cues[index + 1];
  if (!cue || !other) return cues;
  const next = cues.slice();
  next.splice(index, 2, {
    text: `${cue.text}\n${other.text}`.trim(),
    start: cue.start ?? other.start,
    end: other.end,
  });
  return next;
}

/** Moves the times of every cue; the ones without time stay as they are */
export function shiftEditCues(cues: EditCue[], delta: number): { cues: EditCue[]; applied: number } {
  const starts = cues.map((c) => c.start).filter((v): v is number => v !== null);
  if (starts.length === 0) return { cues, applied: 0 };
  const applied = round3(Math.max(delta, -Math.min(...starts)));
  if (applied === 0) return { cues, applied: 0 };
  const move = (v: number | null) => (v === null ? null : round3(v + applied));
  return { applied, cues: cues.map((c) => ({ ...c, start: move(c.start), end: move(c.end) })) };
}
