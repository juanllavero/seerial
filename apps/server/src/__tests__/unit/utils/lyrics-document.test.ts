/**
 * @jest-environment node
 */
import {
  docFromPlainText,
  editableToSyllables,
  parseLrcDoc,
  parseTranslationTexts,
  parseTtmlDoc,
  serializeLrc,
  serializeTranslation,
  serializeTtml,
  shiftDoc,
  splitTextIntoSyllables,
  syllablesToEditable,
  toSyllableLine,
} from '@seerial/domain';
import { buildLyricsFromLrc, buildLyricsFromTtml } from '@/utils/lyricsParser';

const WORD_TTML =
  '<tt xmlns="http://www.w3.org/ns/ttml" xmlns:itunes="http://music.apple.com/lyric-ttml-internal" xmlns:ttm="http://www.w3.org/ns/ttml#metadata" itunes:timing="Word" xml:lang="ja"><head><metadata><ttm:agent type="person" xml:id="v1"/><iTunesMetadata xmlns="http://music.apple.com/lyric-ttml-internal"><translations/><transliterations><transliteration xml:lang="ja-Latn"><text for="L1"><span begin="1.000" end="1.500" xmlns="http://www.w3.org/ns/ttml">sayo</span><span begin="1.500" end="2.000" xmlns="http://www.w3.org/ns/ttml">na</span> <span begin="2.000" end="3.000" xmlns="http://www.w3.org/ns/ttml">ra</span></text></transliteration></transliterations></iTunesMetadata></metadata></head><body dur="0:12.000"><div begin="1.000" end="3.000"><p begin="1.000" end="3.000" itunes:key="L1" ttm:agent="v1"><span begin="1.000" end="1.500">さよ</span><span begin="1.500" end="2.000">な</span> <span begin="2.000" end="3.000">ら</span> <span ttm:role="x-bg"><span begin="2.500" end="3.000">(la)</span></span></p><p begin="9.000" end="12.000" itunes:key="L2" ttm:agent="v2"><span begin="9.000" end="10.000">Hello</span> <span begin="10.000" end="12.000">world</span></p></div></body></tt>';

describe('lyrics document', () => {
  it('round-trips a word-synced TTML through the server parser', () => {
    const doc = parseTtmlDoc(WORD_TTML);
    expect(doc.timing).toBe('Word');
    expect(doc.lines).toHaveLength(2);
    expect(doc.lines[0].background).toHaveLength(1);
    expect(doc.lines[0].pronunciation?.text).toBe('sayona ra');

    const again = serializeTtml(doc);
    expect(buildLyricsFromTtml(again)).toEqual(buildLyricsFromTtml(WORD_TTML));
    expect(parseTtmlDoc(again).lines.map((l) => l.syllables.length)).toEqual([3, 2]);
  });

  it('writes line-synced and unsynced TTML the server can read', () => {
    const doc = docFromPlainText('First line\nSecond line', 'en');
    expect(buildLyricsFromTtml(serializeTtml(doc)).map((l) => l.plainText?.original)).toEqual([
      'First line',
      'Second line',
    ]);

    doc.lines[0].start = 1;
    doc.lines[1].start = 5;
    const ttml = serializeTtml(doc);
    expect(ttml).toContain('itunes:timing="Line"');
    const lines = buildLyricsFromTtml(ttml);
    expect(lines.map((l) => l.startTime)).toEqual([1, 5]);
  });

  it('converts LRC to a syllable TTML and back to ELRC', () => {
    const doc = parseLrcDoc('[00:01.00]ほし\n[00:05.00]Hello world\n');
    const line = toSyllableLine(doc.lines[0]);
    expect(line.syllables.map((s) => s.text)).toEqual(['ほ', 'し']);
    doc.lines[0] = line;
    const elrc = serializeLrc(doc);
    expect(buildLyricsFromLrc(elrc)[0].words?.original).toHaveLength(2);
    expect(buildLyricsFromTtml(serializeTtml(doc))[0].words?.original).toHaveLength(2);
  });

  it('keeps translations in step with the lines of the original', () => {
    const doc = parseTtmlDoc(WORD_TTML);
    const lrc = serializeTranslation(doc, ['Adiós', '']);
    expect(parseTranslationTexts(lrc)).toEqual(['Adiós', '♪']);
    expect(buildLyricsFromTtml(WORD_TTML, lrc)[0].translation).toBe('Adiós');
  });

  it('splits and edits syllables', () => {
    expect(splitTextIntoSyllables('しょうがない ok')).toEqual(['しょ', 'う', 'が', 'な', 'い ', 'ok']);
    const line = toSyllableLine({ ...docFromPlainText('a/b c').lines[0], text: 'a/b c' });
    expect(syllablesToEditable(line)).toBe('a/b c');
    expect(editableToSyllables('a/b/c d').map((s) => s.text)).toEqual(['a', 'b', 'c ', 'd']);
  });
});

describe('half-synced lyrics', () => {
  it('keeps the text of lines that still wait for their time', () => {
    const doc = docFromPlainText('ほし\nそら\nうみ');
    doc.lines = doc.lines.map((l) => toSyllableLine(l));
    // Only the first line was tapped
    doc.lines[0].syllables = [
      { text: 'ほ', start: 1, end: 1.5 },
      { text: 'し', start: 1.5, end: 2 },
    ];
    doc.lines[0].start = 1;
    doc.lines[0].end = 2;

    const ttml = serializeTtml(doc);
    const lines = buildLyricsFromTtml(ttml);
    const texts = lines
      .filter((l) => !l.isBlank)
      .map((l) => l.words?.original.map((w) => w.text).join('') ?? l.plainText?.original);
    expect(texts).toEqual(['ほし', 'そら', 'うみ']);
    expect(lines[0].words?.original).toHaveLength(2);

    const lrc = buildLyricsFromLrc(serializeLrc(doc)).filter((l) => !l.isBlank);
    expect(lrc).toHaveLength(3);
  });
});

describe('shifting lyrics', () => {
  it('moves lines, syllables and pronunciation together, and never before 0', () => {
    const doc = parseTtmlDoc(WORD_TTML);
    const { doc: later, applied } = shiftDoc(doc, 2.5);
    expect(applied).toBe(2.5);
    expect(later.lines[0].start).toBe(3.5);
    expect(later.lines[0].syllables[0].start).toBe(3.5);
    expect(later.lines[0].pronunciation?.syllables?.[0].start).toBe(3.5);
    expect(buildLyricsFromTtml(serializeTtml(later))[0].startTime).toBe(3.5);

    const { doc: earlier, applied: back } = shiftDoc(doc, -10);
    expect(back).toBe(-1);
    expect(earlier.lines[0].start).toBe(0);
  });
});
