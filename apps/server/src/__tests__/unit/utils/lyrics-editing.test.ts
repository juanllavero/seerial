/**
 * @jest-environment node
 */
import {
  applyLineEdit,
  canMarkSilence,
  clearLineTimes,
  copyLineTimes,
  cutLine,
  type DocLine,
  detectLyricsTiming,
  docFromPlainText,
  earliestMark,
  findSyncedTwin,
  findSyncLine,
  firstPendingPiece,
  insertLine,
  isPending,
  joinWithNext,
  type LyricsDoc,
  lineSyncState,
  markSilence,
  markSlot,
  nudgeLine,
  nudgeSlot,
  parseLrcDoc,
  parseTtmlDoc,
  serializeLrc,
  serializeTtml,
  spreadSplit,
} from '@seerial/domain';

/** Taps the pieces of a line at the given times; the last one is the end of the line */
function sing(doc: LyricsDoc, line: number, times: number[]): LyricsDoc {
  return times.reduce((d, time, piece) => markSlot(d, { line, piece }, time, 'syllable'), doc);
}
const times = (line: DocLine) => line.syllables.map((s) => [s.text.trim(), s.start, s.end]);
const edit = (line: DocLine, text: string, split = true) =>
  applyLineEdit(line, text, split) as DocLine;

describe('marking times', () => {
  it('ends each syllable where the next one starts, and leaves the other lines alone', () => {
    const doc = docFromPlainText('hello big world\nsecond line');
    const next = sing(doc, 0, [1, 2, 3, 4]);
    expect(times(next.lines[0])).toEqual([
      ['hello', 1, 2],
      ['big', 2, 3],
      ['world', 3, 4],
    ]);
    expect([next.lines[0].start, next.lines[0].end]).toEqual([1, 4]);
    expect(next.lines[1]).toBe(doc.lines[1]);
  });

  it('keeps a silence marked between two words', () => {
    let doc = sing(docFromPlainText('hello world'), 0, [1]);
    const slot = { line: 0, piece: 1 };
    expect(canMarkSilence(doc, slot, 'syllable')).toBe(true);
    doc = markSilence(doc, slot, 1.5, 'syllable');
    doc = markSlot(doc, slot, 3, 'syllable', true);
    expect(times(doc.lines[0])).toEqual([
      ['hello', 1, 1.5],
      ['world', 3, null],
    ]);
  });

  it('knows when a tap comes before what was already marked', () => {
    let doc = sing(docFromPlainText('one two\nthree four\nfive'), 0, [1, 2, 3]);
    expect(earliestMark(doc, { line: 0, piece: 0 }, 'syllable')).toBeNull();
    expect(earliestMark(doc, { line: 0, piece: 1 }, 'syllable')).toBe(1);
    // A line of the same voice starts after the last syllable of the one before
    expect(earliestMark(doc, { line: 1, piece: 0 }, 'syllable')).toBe(2);
    // The other voice can overlap it
    const duet = {
      ...doc,
      lines: doc.lines.map((l, i) => (i === 1 ? { ...l, agent: 'v2' as const } : l)),
    };
    expect(earliestMark(duet, { line: 1, piece: 0 }, 'syllable')).toBe(1);
    // Lines without times are skipped
    expect(earliestMark(doc, { line: 2, piece: 0 }, 'syllable')).toBe(2);
    // After a silence, the word comes after it
    doc = markSilence(sing(doc, 1, [4]), { line: 1, piece: 1 }, 4.5, 'syllable');
    expect(earliestMark(doc, { line: 1, piece: 1 }, 'syllable')).toBe(4.5);
  });

  it('knows where a line that was left halfway has to go on', () => {
    let doc = docFromPlainText('one two three\nnext');
    expect(firstPendingPiece(doc.lines[0], 'syllable')).toBe(0);
    doc = sing(doc, 0, [1, 2]);
    expect(lineSyncState(doc.lines[0], 'syllable')).toBe('partial');
    expect(firstPendingPiece(doc.lines[0], 'syllable')).toBe(2);
    doc = markSlot(doc, { line: 0, piece: 2 }, 3, 'syllable');
    // Only the end is missing
    expect(firstPendingPiece(doc.lines[0], 'syllable')).toBe(3);
    doc = markSlot(doc, { line: 0, piece: 3 }, 4, 'syllable');
    expect(firstPendingPiece(doc.lines[0], 'syllable')).toBe(-1);
    expect(findSyncLine(doc, 'syllable', 0, isPending)).toBe(1);
  });

  it('singing a line again from the middle leaves the rest of it waiting', () => {
    const doc = sing(docFromPlainText('one two three'), 0, [1, 2, 3, 4]);
    const again = markSlot(doc, { line: 0, piece: 1 }, 2.5, 'syllable');
    expect(times(again.lines[0])).toEqual([
      ['one', 1, 2.5],
      ['two', 2.5, null],
      ['three', null, null],
    ]);
  });

  it('a line whose end was never marked is still written by syllable', () => {
    const doc = sing(docFromPlainText('hello world\nnext'), 0, [1, 2]);
    const read = parseTtmlDoc(serializeTtml(doc));
    expect(times(read.lines[0])).toEqual([
      ['hello', 1, 2],
      ['world', 2, 2.6],
    ]);
    expect(serializeLrc(doc)).toContain('<00:02.60>');
  });

  it('moves a line that is synced by syllable as a whole', () => {
    const doc = sing(docFromPlainText('hello world'), 0, [1, 2, 3]);
    const moved = markSlot(doc, { line: 0, piece: 0 }, 5, 'line');
    expect(times(moved.lines[0])).toEqual([
      ['hello', 5, 6],
      ['world', 6, 7],
    ]);
    expect(nudgeLine(doc, 0, -4).lines[0].start).toBe(0);
    expect(lineSyncState(clearLineTimes(doc, 0, 'syllable').lines[0], 'syllable')).toBe('none');
  });

  it('moves one syllable without separating it from the one before', () => {
    const doc = sing(docFromPlainText('hello world'), 0, [1, 2, 3]);
    expect(times(nudgeSlot(doc, { line: 0, piece: 1 }, 0.1, 'syllable').lines[0])).toEqual([
      ['hello', 1, 2.1],
      ['world', 2.1, 3],
    ]);
    expect(nudgeSlot(doc, { line: 0, piece: 2 }, -5, 'syllable').lines[0].end).toBe(2.02);
  });
});

describe('editing a line that is already synced', () => {
  const synced = () => sing(docFromPlainText('hello big world'), 0, [1, 2, 3, 4]).lines[0];

  it('a corrected word keeps its times', () => {
    expect(times(edit(synced(), 'hello bug world'))).toEqual([
      ['hello', 1, 2],
      ['bug', 2, 3],
      ['world', 3, 4],
    ]);
  });

  it('cutting a word shares its time and touches nothing else', () => {
    const line = edit(synced(), 'hel/lo big world');
    expect(times(line)).toEqual([
      ['hel', 1, 1.6],
      ['lo', 1.6, 2],
      ['big', 2, 3],
      ['world', 3, 4],
    ]);
    expect(line.syllables.map((s) => !!s.estimated)).toEqual([true, true, false, false]);
    // And joining it back
    expect(times(edit(line, 'hello big world'))[0]).toEqual(['hello', 1, 2]);
  });

  it('a new word takes its time from the one before it, and a removed one just goes', () => {
    const line = edit(synced(), 'hello big big world');
    expect(line.syllables.every((s) => s.start !== null && s.end !== null)).toBe(true);
    expect(times(line).at(-1)).toEqual(['world', 3, 4]);
    expect(times(edit(synced(), 'hello world'))).toEqual([
      ['hello', 1, 2],
      ['world', 3, 4],
    ]);
    expect(times(edit(synced(), 'oh hello big world')).slice(2)).toEqual([
      ['big', 2, 3],
      ['world', 3, 4],
    ]);
  });

  it('halfway through a line, what is sung stays and the rest keeps waiting', () => {
    const doc = sing(docFromPlainText('one two three four'), 0, [1, 2]);
    const line = edit(doc.lines[0], 'one two thr/ee and four');
    expect(times(line).slice(0, 2)).toEqual([
      ['one', 1, 2],
      ['two', 2, null],
    ]);
    expect(firstPendingPiece(line, 'syllable')).toBe(2);
  });

  it('editing as plain text keeps the syllables of the words that stay', () => {
    const line = edit(edit(synced(), 'hel/lo big world'), 'hello big planet', false);
    expect(line.syllables.map((s) => s.text)).toEqual(['hel', 'lo ', 'big ', 'planet']);
    expect(times(line).at(-1)).toEqual(['planet', 3, 4]);
  });

  it('keeps the times of the background voices that did not change', () => {
    let doc = docFromPlainText('x');
    doc.lines[0] = edit(doc.lines[0], 'hello (ooh yeah)');
    doc = [1, 2, 3].reduce(
      (d, time, piece) => markSlot(d, { line: 0, piece }, time, 'background'),
      doc,
    );
    const line = edit(doc.lines[0], 'hello (ooh ooh yeah)');
    expect(line.background.map((s) => s.text.trim())).toEqual(['(ooh', 'ooh', 'yeah)']);
    expect(line.background.at(-1)).toMatchObject({ start: 2, end: 3 });
  });
});

describe('cutting, joining and repeating lines', () => {
  it('cuts a line and joins it back with its times', () => {
    const doc = sing(docFromPlainText('one two three\nlast'), 0, [1, 2, 3, 4]);
    const cut = cutLine(doc, 0, 2);
    expect(cut.lines.map((l) => l.syllables.map((s) => s.text).join('') || l.text)).toEqual([
      'one two',
      'three',
      'last',
    ]);
    expect(cut.lines.map((l) => [l.start, l.end])).toEqual([
      [1, 3],
      [3, 4],
      [null, null],
    ]);
    expect(new Set(cut.lines.map((l) => l.id)).size).toBe(3);
    expect(times(joinWithNext(cut, 0).lines[0])).toEqual(times(doc.lines[0]));
    expect(cutLine(docFromPlainText('one two'), 0, 1).lines.map((l) => l.text)).toEqual([
      'one',
      'two',
    ]);
  });

  it('adds a line without touching the others', () => {
    const doc = sing(docFromPlainText('one\ntwo'), 0, [1, 2]);
    const next = insertLine(doc, 1, 'new');
    expect(next.lines[0]).toBe(doc.lines[0]);
    expect(next.lines[2]).toBe(doc.lines[1]);
    expect(new Set(next.lines.map((l) => l.id)).size).toBe(3);
  });

  it('sings a repeated line like the first time', () => {
    const doc = sing(docFromPlainText('La la, hey!\nother\nla la hey'), 0, [1, 1.5, 2, 3]);
    expect(findSyncedTwin(doc, 2)).toBe(0);
    expect(findSyncedTwin(doc, 1)).toBe(-1);
    expect(times(copyLineTimes(doc, 0, 2, 11).lines[2])).toEqual([
      ['la', 11, 11.5],
      ['la', 11.5, 12],
      ['hey', 12, 13],
    ]);
  });

  it('cuts the repeated lines alike, but never the ones already synced', () => {
    let doc = docFromPlainText('hello\nhello\nhello');
    doc = sing(doc, 1, [5, 6]);
    doc.lines[0] = edit(doc.lines[0], 'hel/lo');
    const { doc: next, count } = spreadSplit(doc, 0);
    expect(count).toBe(1);
    expect(next.lines[1]).toBe(doc.lines[1]);
    expect(next.lines[2].syllables.map((s) => s.text)).toEqual(['hel', 'lo']);
  });
});

describe('how a file is synced', () => {
  it('tells text, lines and words apart', () => {
    const doc = docFromPlainText('hello world\nbye');
    expect(detectLyricsTiming(serializeTtml(doc), 'ttml')).toBe('None');
    const words = sing(sing(doc, 0, [1, 2, 3]), 1, [4, 5]);
    expect(detectLyricsTiming(serializeTtml(words), 'ttml')).toBe('Word');
    expect(detectLyricsTiming(serializeLrc(words), 'lrc')).toBe('Word');
    expect(detectLyricsTiming('[ar:Someone]\n[00:01.00]Hello\n', 'lrc')).toBe('Line');
    expect(detectLyricsTiming('[ar:Someone]\nHello\n', 'lrc')).toBe('None');
    expect(detectLyricsTiming('[ar:Someone]\n\n', 'lrc')).toBeNull();
    expect(detectLyricsTiming('<tt><body></body></tt>', 'ttml')).toBeNull();
  });

  it('opens an LRC without times as text to be synced', () => {
    const doc = parseLrcDoc('[ar:Someone]\nHello\n\nWorld\n');
    expect(doc.lines.map((l) => [l.text, l.start])).toEqual([
      ['Hello', null],
      ['World', null],
    ]);
  });
});
