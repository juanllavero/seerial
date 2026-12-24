/**
 * @jest-environment node
 */
import {
  getEmphasizedSyllables,
  getLetterWaves,
  getSegmentTiming,
  isEmphasizedWord,
} from '@seerial/domain';

const word = (text: string, start: number, end: number) => [
  { text, startTime: start, endTime: end },
];

describe('isEmphasizedWord', () => {
  // Words of "Stranger Than Heaven" (Ado) that Apple Music does / does not animate
  it.each([
    ['place', 7.065, 8.536],
    ['alone', 9.388, 11.01],
    ['gates', 12.571, 14.024],
    ['heaven', 26.123, 27.392],
  ])('animates %s (short and held)', (text, start, end) => {
    expect(isEmphasizedWord(word(text, start, end))).toBe(true);
  });

  it.each([
    ['pain', 15.463, 16.333],
    ['made', 16.755, 17.431],
    ['weapon', 17.944, 18.91],
    ['Stranger', 24.825, 25.753],
  ])('does not animate %s (under 1 s)', (text, start, end) => {
    expect(isEmphasizedWord(word(text, start, end))).toBe(false);
  });

  it('does not animate a long word, however long it is held', () => {
    expect(isEmphasizedWord(word('somewhere', 20.39, 22.106))).toBe(false);
  });

  it('measures a word split in syllables as a whole', () => {
    expect(
      isEmphasizedWord([
        { text: 'hea', startTime: 0, endTime: 0.6 },
        { text: 'ven', startTime: 0.6, endTime: 1.2 },
      ]),
    ).toBe(true);
  });
});

describe('getEmphasizedSyllables', () => {
  it('animates the held syllable of a word too long to be animated whole', () => {
    // "everyone" in "Enter Sandman" (Ado)
    expect(
      getEmphasizedSyllables([
        { text: 'every', startTime: 75.264, endTime: 75.788 },
        { text: 'one', startTime: 75.788, endTime: 77.465 },
      ]),
    ).toEqual([false, true]);
  });

  it('animates all of a word that qualifies as a whole', () => {
    expect(
      getEmphasizedSyllables([
        { text: 'En', startTime: 97.291, endTime: 98.283 },
        { text: 'ter:', startTime: 98.283, endTime: 98.982 },
      ]),
    ).toEqual([true, true]);
  });
});

describe('getLetterWaves', () => {
  const letters = [
    { start: 0, end: 0.25 },
    { start: 0.25, end: 1 },
  ];
  const wavesAt = (endTime: number, audioTime: number) =>
    getLetterWaves(
      letters,
      getSegmentTiming({ startTime: 1, endTime }, true, false, audioTime, 0, 0),
    );

  it('swells each letter when the fill gets to it, for as long as it fills', () => {
    expect(wavesAt(3, 0)).toEqual([
      { delayMs: 1000, durationMs: 2000 },
      { delayMs: 1500, durationMs: 6000 },
    ]);
  });

  it('is slower the longer the word is held', () => {
    expect(wavesAt(5, 1)[1]).toEqual({ delayMs: 1000, durationMs: 12000 });
  });

  it('does not make a jolt of a fast letter', () => {
    expect(wavesAt(1.4, 0)[0].durationMs).toBe(700);
  });

  it('catches up with a piece that is already filling', () => {
    expect(wavesAt(3, 2).map((wave) => wave.delayMs)).toEqual([-1000, -500]);
  });
});
