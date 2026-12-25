/**
 * What the lyrics editor does to a document while it is synced and corrected: marking times,
 * moving them, cutting and joining lines. Every operation returns a new document and touches only
 * the line it is told to: the times of the others are never altered.
 */

import {
  alignLinePronunciation,
  type DocLine,
  type DocSyllable,
  fitLineToSyllables,
  hasPieces,
  isSyllableLine,
  type LyricsDoc,
  lineText,
  pronTextFromPieces,
  round3,
  splitTextIntoSyllables,
} from './lyrics-document';

/** What is being timed: whole lines, their syllables, or their background voices */
export type SyncTarget = 'line' | 'syllable' | 'background';

/** How far the timing of a line has got. `empty`: there is nothing to time in it */
export type LineSyncState = 'empty' | 'none' | 'partial' | 'done';

/**
 * A place to put a time on: the start of a piece of a line or, with `piece` past the last one, the
 * moment the line stops being sung. Whole lines only have piece 0.
 */
export interface SyncSlot {
  line: number;
  piece: number;
}

export const MIN_PIECE_S = 0.02;

// ─── Reading ────────────────────────────────────────────────────────────────────────────────────

/** The line cut into syllables, the ones it has or new ones that wait for their times */
export function asSyllableLine(line: DocLine): DocLine {
  if (isSyllableLine(line)) return line;
  const pieces = splitTextIntoSyllables(line.text);
  if (pieces.length === 0) return line;
  return alignLinePronunciation({
    ...line,
    text: '',
    syllables: pieces.map((text) => ({ text, start: null, end: null })),
  });
}

/** The pieces a target times in a line (none when it times the line as a whole) */
export function syncPieces(line: DocLine, target: SyncTarget): DocSyllable[] {
  if (target === 'line') return [];
  return target === 'background' ? line.background : asSyllableLine(line).syllables;
}

/** How many places there are to put a time on in a line */
export function slotCount(line: DocLine, target: SyncTarget): number {
  if (target === 'line') return lineText(line).trim() ? 1 : 0;
  const pieces = syncPieces(line, target).length;
  return pieces === 0 ? 0 : pieces + 1;
}

export function lineSyncState(line: DocLine, target: SyncTarget): LineSyncState {
  if (target === 'line') {
    if (!lineText(line).trim()) return 'empty';
    return line.start === null ? 'none' : 'done';
  }
  const pieces = target === 'background' ? line.background : line.syllables;
  if (pieces.length === 0) {
    return target === 'syllable' && lineText(line).trim() ? 'none' : 'empty';
  }
  if (pieces.every((s) => s.start === null)) return 'none';
  return pieces.every((s) => s.start !== null) && pieces.at(-1)?.end !== null ? 'done' : 'partial';
}

/** The first place of the line still waiting for its time; -1 when there is none */
export function firstPendingPiece(line: DocLine, target: SyncTarget): number {
  const state = lineSyncState(line, target);
  if (state === 'empty' || state === 'done') return -1;
  if (state === 'none') return 0;
  const pieces = syncPieces(line, target);
  const pending = pieces.findIndex((s) => s.start === null);
  return pending >= 0 ? pending : pieces.length;
}

/** The next line with something to time, from `from` on (included); -1 when there is none */
export function findSyncLine(
  doc: LyricsDoc,
  target: SyncTarget,
  from: number,
  accept: (state: LineSyncState) => boolean = () => true,
): number {
  for (let i = Math.max(0, from); i < doc.lines.length; i++) {
    const state = lineSyncState(doc.lines[i], target);
    if (state !== 'empty' && accept(state)) return i;
  }
  return -1;
}

export const isPending = (state: LineSyncState): boolean =>
  state === 'none' || state === 'partial';

export function syncProgress(
  doc: LyricsDoc,
  target: SyncTarget,
): { done: number; total: number } {
  const states = doc.lines.map((l) => lineSyncState(l, target)).filter((s) => s !== 'empty');
  return { done: states.filter((s) => s === 'done').length, total: states.length };
}

/** The time a slot has, or null */
export function slotTime(doc: LyricsDoc, slot: SyncSlot, target: SyncTarget): number | null {
  const line = doc.lines[slot.line];
  if (!line) return null;
  if (target === 'line') return line.start;
  const pieces = target === 'background' ? line.background : line.syllables;
  return slot.piece >= pieces.length
    ? (pieces.at(-1)?.end ?? null)
    : (pieces[slot.piece]?.start ?? null);
}

/** The latest moment something is timed at before a line, or null */
export function timeBefore(doc: LyricsDoc, line: number): number | null {
  for (let i = line - 1; i >= 0; i--) {
    const { start, syllables } = doc.lines[i];
    if (start !== null) return syllables.at(-1)?.end ?? start;
  }
  return null;
}

/** The line being sung at a moment: the last one that has started. -1 before the first */
export function lineAt(doc: LyricsDoc, time: number): number {
  let found = -1;
  let latest = Number.NEGATIVE_INFINITY;
  doc.lines.forEach((line, i) => {
    if (line.start !== null && line.start <= time && line.start >= latest && lineText(line).trim()) {
      found = i;
      latest = line.start;
    }
  });
  return found;
}

// ─── Marking ────────────────────────────────────────────────────────────────────────────────────

function replaceLine(doc: LyricsDoc, index: number, line: DocLine): LyricsDoc {
  const lines = doc.lines.slice();
  lines[index] = line;
  return { ...doc, lines };
}

/** The line with the pieces of the target replaced, and its own start and end kept in step */
function withPieces(line: DocLine, target: SyncTarget, pieces: DocSyllable[]): DocLine {
  if (target === 'background') return { ...line, background: pieces };
  const starts = pieces.map((s) => s.start).filter((v): v is number => v !== null);
  const ends = pieces.map((s) => s.end).filter((v): v is number => v !== null);
  return {
    ...line,
    syllables: pieces,
    start: starts.length ? Math.min(...starts) : null,
    end: ends.length ? Math.max(...ends) : null,
  };
}

const marked = (s: DocSyllable, start: number | null, end: number | null): DocSyllable => {
  const { estimated: _estimated, ...rest } = s;
  return { ...rest, start, end };
};

/** The whole line, moved in time: its syllables and background voices keep their place in it */
function moveLine(line: DocLine, delta: number): DocLine {
  const move = (value: number | null) =>
    value === null ? null : round3(Math.max(0, value + delta));
  const moveAll = (list: DocSyllable[]) =>
    list.map((s) => ({ ...s, start: move(s.start), end: move(s.end) }));
  return {
    ...line,
    start: move(line.start),
    end: move(line.end),
    syllables: moveAll(line.syllables),
    background: moveAll(line.background),
  };
}

/**
 * Puts a time on a slot. A piece ends the one before it, unless a silence was marked in between
 * (`afterSilence`), and the pieces after it are left waiting: they are sung again from there.
 */
export function markSlot(
  doc: LyricsDoc,
  slot: SyncSlot,
  time: number,
  target: SyncTarget,
  afterSilence = false,
): LyricsDoc {
  const old = doc.lines[slot.line];
  if (!old) return doc;

  if (target === 'line') {
    const next =
      isSyllableLine(old) && old.start !== null
        ? moveLine(old, Math.max(0, time) - old.start)
        : { ...old, start: round3(time), end: null };
    return replaceLine(doc, slot.line, next);
  }

  const line = target === 'syllable' ? asSyllableLine(old) : old;
  const pieces = syncPieces(line, target).slice();
  const previous = pieces[slot.piece - 1];
  const at = round3(
    previous?.start == null ? Math.max(0, time) : Math.max(time, previous.start + MIN_PIECE_S),
  );

  if (previous && previous.start !== null && !(afterSilence && slot.piece < pieces.length)) {
    pieces[slot.piece - 1] = marked(previous, previous.start, at);
  }
  for (let i = slot.piece; i < pieces.length; i++) {
    pieces[i] = marked(pieces[i], i === slot.piece ? at : null, null);
  }
  return replaceLine(doc, slot.line, withPieces(line, target, pieces));
}

/** Can a silence be marked before this slot? Only after a complete word that has started. */
export function canMarkSilence(doc: LyricsDoc, slot: SyncSlot, target: SyncTarget): boolean {
  const line = doc.lines[slot.line];
  if (!line || target === 'line') return false;
  const pieces = syncPieces(line, target);
  const previous = pieces[slot.piece - 1];
  return (
    slot.piece < pieces.length &&
    !!previous &&
    previous.start !== null &&
    /\s$/.test(previous.text)
  );
}

/**
 * The moment a slot has to come after, or null when nothing says it. The song starts sounding a
 * little before the place to mark, and a tap that comes then belongs to what was already marked.
 */
export function earliestMark(doc: LyricsDoc, slot: SyncSlot, target: SyncTarget): number | null {
  const line = doc.lines[slot.line];
  if (!line) return null;
  if (slot.piece > 0 && target !== 'line') {
    const previous = syncPieces(line, target)[slot.piece - 1];
    if (!previous || previous.start === null) return null;
    // A silence was marked: the piece goes after it
    const silent = slotTime(doc, slot, target) === null && previous.end !== null;
    return silent && slot.piece < syncPieces(line, target).length ? previous.end : previous.start;
  }
  if (target === 'background') return null;
  for (let i = slot.line - 1; i >= 0; i--) {
    const other = doc.lines[i];
    if (other.start === null) continue;
    // Two voices can overlap; the same one cannot start a line before its last syllable
    const last = other.agent === line.agent ? other.syllables.at(-1)?.start : null;
    return last ?? other.start;
  }
  return null;
}

/** Ends the piece before the slot, which has not started yet: there is a silence in between */
export function markSilence(
  doc: LyricsDoc,
  slot: SyncSlot,
  time: number,
  target: SyncTarget,
): LyricsDoc {
  if (!canMarkSilence(doc, slot, target)) return doc;
  const line = doc.lines[slot.line];
  const pieces = syncPieces(line, target).slice();
  const previous = pieces[slot.piece - 1];
  const start = previous.start as number;
  pieces[slot.piece - 1] = marked(previous, start, round3(Math.max(time, start + MIN_PIECE_S)));
  return replaceLine(doc, slot.line, withPieces(line, target, pieces));
}

/** Takes the times of a line away, for what the target times */
export function clearLineTimes(doc: LyricsDoc, index: number, target: SyncTarget): LyricsDoc {
  const line = doc.lines[index];
  if (!line) return doc;
  if (target === 'background') {
    return replaceLine(doc, index, {
      ...line,
      background: line.background.map((s) => marked(s, null, null)),
    });
  }
  return replaceLine(doc, index, {
    ...line,
    start: null,
    end: null,
    syllables: line.syllables.map((s) => marked(s, null, null)),
  });
}

// ─── Adjusting ──────────────────────────────────────────────────────────────────────────────────

/** Moves one time: the start of a piece, or the end of the line (`piece` past the last one) */
export function nudgeSlot(
  doc: LyricsDoc,
  slot: SyncSlot,
  delta: number,
  target: SyncTarget,
): LyricsDoc {
  const line = doc.lines[slot.line];
  if (!line) return doc;
  const pieces = (target === 'background' ? line.background : line.syllables).slice();
  if (target === 'line' || pieces.length === 0) {
    return target === 'background' ? doc : nudgeLine(doc, slot.line, delta);
  }

  if (slot.piece >= pieces.length) {
    const last = pieces[pieces.length - 1];
    if (last.start === null || last.end === null) return doc;
    pieces[pieces.length - 1] = marked(
      last,
      last.start,
      round3(Math.max(last.start + MIN_PIECE_S, last.end + delta)),
    );
  } else {
    const piece = pieces[slot.piece];
    if (piece.start === null) return doc;
    const previous: DocSyllable | undefined = pieces[slot.piece - 1];
    const floor = previous?.start == null ? 0 : previous.start + MIN_PIECE_S;
    const ceiling = (piece.end ?? Number.POSITIVE_INFINITY) - MIN_PIECE_S;
    const start = round3(Math.min(ceiling, Math.max(floor, piece.start + delta)));
    // A piece that started where the one before ended keeps touching it
    if (
      previous &&
      previous.end !== null &&
      (Math.abs(previous.end - piece.start) < 0.005 || previous.end > start)
    ) {
      pieces[slot.piece - 1] = { ...previous, end: start };
    }
    pieces[slot.piece] = marked(piece, start, piece.end);
  }

  return replaceLine(
    doc,
    slot.line,
    target === 'background'
      ? { ...line, background: pieces }
      : fitLineToSyllables({ ...line, syllables: pieces }),
  );
}

/** Moves a whole line, with everything in it, never before 0 */
export function nudgeLine(doc: LyricsDoc, index: number, delta: number): LyricsDoc {
  const line = doc.lines[index];
  if (!line || line.start === null) return doc;
  const times = [line.start, ...line.background.map((s) => s.start)].filter(
    (v): v is number => v !== null,
  );
  const applied = Math.max(delta, -Math.min(...times));
  return applied === 0 ? doc : replaceLine(doc, index, moveLine(line, applied));
}

// ─── Lines ──────────────────────────────────────────────────────────────────────────────────────

/** An id no other line of the document has */
export function freshLineId(doc: LyricsDoc): string {
  const taken = new Set(doc.lines.map((l) => l.id));
  let n = doc.lines.length + 1;
  while (taken.has(`L${n}`)) n++;
  return `L${n}`;
}

/** Adds an empty line at a position, sung by the same voice as its neighbour */
export function insertLine(doc: LyricsDoc, at: number, text = ''): LyricsDoc {
  const lines = doc.lines.slice();
  lines.splice(at, 0, {
    id: freshLineId(doc),
    agent: (doc.lines[at - 1] ?? doc.lines[at])?.agent ?? 'v1',
    text,
    syllables: [],
    background: [],
    start: null,
    end: null,
  });
  return { ...doc, lines };
}

export function removeLine(doc: LyricsDoc, index: number): LyricsDoc {
  return { ...doc, lines: doc.lines.filter((_, i) => i !== index) };
}

const trimLastPiece = (pieces: DocSyllable[]): DocSyllable[] =>
  pieces.map((s, i) => (i === pieces.length - 1 ? { ...s, text: s.text.trimEnd() } : s));

/** Cuts a line in two: `piece` becomes the first of the new one. Every piece keeps its times. */
export function cutLine(doc: LyricsDoc, index: number, piece: number): LyricsDoc {
  const line = doc.lines[index];
  if (!line) return doc;
  const whole = asSyllableLine(line);
  if (piece < 1 || piece >= whole.syllables.length) return doc;

  const part = (pieces: DocSyllable[]): Partial<DocLine> =>
    isSyllableLine(line)
      ? { text: '', syllables: trimLastPiece(pieces) }
      : {
          text: pieces
            .map((s) => s.text)
            .join('')
            .trim(),
          syllables: [],
        };
  const left = whole.syllables.slice(0, piece);
  const right = whole.syllables.slice(piece);
  const cutPronunciation = (pieces: DocSyllable[]) => {
    const text = pronTextFromPieces({ ...whole, syllables: pieces });
    return text ? { text } : undefined;
  };

  // A transliteration that is not cut by syllable stays whole in the first line
  const pieces = hasPieces(whole);
  const first = fitLineToSyllables({
    ...line,
    ...part(left),
    background: [],
    end: left.at(-1)?.end ?? null,
    pronunciation: pieces ? cutPronunciation(left) : line.pronunciation,
  });
  const second = fitLineToSyllables({
    ...line,
    ...part(right),
    id: freshLineId(doc),
    start: right[0].start,
    end: right.at(-1)?.end ?? null,
    pronunciation: pieces ? cutPronunciation(right) : undefined,
  });

  const lines = doc.lines.slice();
  lines.splice(index, 1, first, second);
  return { ...doc, lines };
}

/** Joins a line with the one after it. The pieces of both keep their times. */
export function joinWithNext(doc: LyricsDoc, index: number): LyricsDoc {
  const line = doc.lines[index];
  const next = doc.lines[index + 1];
  if (!line || !next) return doc;

  const pronunciation = [line.pronunciation?.text, next.pronunciation?.text]
    .filter(Boolean)
    .join(' ');
  let joined: DocLine = {
    ...line,
    background: [...line.background, ...next.background],
    pronunciation: pronunciation ? { text: pronunciation } : undefined,
  };

  if (isSyllableLine(line) || isSyllableLine(next)) {
    const left = asSyllableLine(line).syllables;
    const right = asSyllableLine(next).syllables;
    joined = fitLineToSyllables({
      ...joined,
      text: '',
      syllables: [
        ...left.map((s, i) =>
          i === left.length - 1 && right.length ? { ...s, text: `${s.text.trimEnd()} ` } : s,
        ),
        ...right,
      ],
    });
  } else {
    joined.text = `${line.text} ${next.text}`.trim();
    joined.start = line.start ?? next.start;
    joined.end = next.end;
  }

  const lines = doc.lines.slice();
  lines.splice(index, 2, joined);
  return { ...doc, lines };
}

// ─── Repeated lines (choruses) ──────────────────────────────────────────────────────────────────

const comparable = (line: DocLine): string =>
  lineText(line)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The nearest line with the same words that is already synced by syllable; -1 if there is none */
export function findSyncedTwin(doc: LyricsDoc, index: number): number {
  const wanted = doc.lines[index] ? comparable(doc.lines[index]) : '';
  if (!wanted) return -1;
  let best = -1;
  doc.lines.forEach((line, i) => {
    if (i === index || lineSyncState(line, 'syllable') !== 'done') return;
    if (comparable(line) !== wanted) return;
    if (best < 0 || Math.abs(i - index) < Math.abs(best - index)) best = i;
  });
  return best;
}

/** Sings a line like another with the same words, starting at `start` */
export function copyLineTimes(
  doc: LyricsDoc,
  from: number,
  to: number,
  start: number,
): LyricsDoc {
  const source = doc.lines[from];
  const line = doc.lines[to];
  if (!source || !line || source.start === null) return doc;

  const delta = start - source.start;
  const move = (value: number | null) => (value === null ? null : round3(Math.max(0, value + delta)));
  const own = asSyllableLine(line).syllables;
  const sameCut = own.length === source.syllables.length;
  const syllables = source.syllables.map((s, i) => ({
    ...(sameCut ? marked(own[i], null, null) : { text: s.text, ...(s.pron ? { pron: s.pron } : {}) }),
    start: move(s.start),
    end: move(s.end),
  }));
  const background =
    line.background.length === source.background.length
      ? line.background.map((s, i) =>
          marked(s, move(source.background[i].start), move(source.background[i].end)),
        )
      : line.background;
  const next = fitLineToSyllables({ ...line, text: '', syllables, background });
  return replaceLine(doc, to, sameCut ? next : alignLinePronunciation(next));
}

/**
 * Cuts into the same syllables the other lines with the very same text, only when nothing of them
 * is timed by syllable yet. Says how many were changed.
 */
export function spreadSplit(doc: LyricsDoc, index: number): { doc: LyricsDoc; count: number } {
  const source = doc.lines[index];
  if (!source || !isSyllableLine(source)) return { doc, count: 0 };
  const cut = (line: DocLine) => syncPieces(line, 'syllable').map((s) => s.text.trim());
  const wanted = cut(source).join('/');
  let count = 0;
  const lines = doc.lines.map((line, i) => {
    if (i === index || lineSyncState(line, 'syllable') !== 'none') return line;
    if (lineText(line) !== lineText(source) || cut(line).join('/') === wanted) return line;
    count++;
    return alignLinePronunciation({
      ...line,
      text: '',
      syllables: source.syllables.map((s) => ({ text: s.text, start: null, end: null })),
    });
  });
  return count > 0 ? { doc: { ...doc, lines }, count } : { doc, count };
}
