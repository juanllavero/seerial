/**
 * @jest-environment node
 */
import { alignTransliteration } from '@/utils/transliterationAlignment';

const word = (text: string, startTime: number) => ({ text, startTime, endTime: startTime + 1 });
const texts = (words: { text: string }[] | null) => words?.map((w) => w.text);

describe('transliteration alignment', () => {
  it('splits a line among the words using the kana as anchors', () => {
    const words = [word('こわば', 0), word('る', 1), word('心', 2)];

    expect(texts(alignTransliteration(words, 'kowaba ru kokoro'))).toEqual([
      'kowaba ',
      'ru ',
      'kokoro',
    ]);
  });

  it('keeps the timing of each original word', () => {
    const words = [word('愛の', 5), word('ネタバレ', 7)];

    expect(alignTransliteration(words, 'ai no netabare')).toEqual([
      { text: 'ai no ', startTime: 5, endTime: 6 },
      { text: 'netabare', startTime: 7, endTime: 8 },
    ]);
  });

  it('gives a kanji word the stretch between the kana around it', () => {
    const words = [word('正しさとは', 0), word('愚かさ', 1), word('とは', 2)];

    expect(texts(alignTransliteration(words, 'tadashisa to wa orokasa to wa'))).toEqual([
      'tadashisa to wa ',
      'orokasa ',
      'to wa',
    ]);
  });

  it('reads the particles は, を and へ as wa, o and e', () => {
    const words = [word('私は', 0), word('空を', 1), word('見る', 2)];

    expect(texts(alignTransliteration(words, 'watashi wa sora o miru'))).toEqual([
      'watashi wa ',
      'sora o ',
      'miru',
    ]);
  });

  it('handles long vowels, small tsu and katakana', () => {
    const words = [word('うっせぇ', 0), word('ルール', 1), word('じゃ', 2)];

    expect(texts(alignTransliteration(words, 'ussee ruuru ja'))).toEqual([
      'ussee ',
      'ruuru ',
      'ja',
    ]);
  });

  it('matches Latin words with themselves', () => {
    const words = [word('Fly', 0), word('高く', 1)];

    expect(texts(alignTransliteration(words, 'fly takaku'))).toEqual(['fly ', 'takaku']);
  });

  it('leaves out a word that gets no text', () => {
    const words = [word('愛', 0), word('、', 1), word('夢', 2)];

    expect(texts(alignTransliteration(words, 'ai yume'))).toEqual(['ai ', 'yume']);
  });

  it('gives up when the text does not fit the words', () => {
    const words = [word('ネタバレ', 0), word('ですよ', 1)];

    expect(alignTransliteration(words, 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz')).toBeNull();
  });

  it('returns null with no text or no words', () => {
    expect(alignTransliteration([], 'ai')).toBeNull();
    expect(alignTransliteration([word('愛', 0)], '  ')).toBeNull();
  });
});
