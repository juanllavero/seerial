/**
 * @jest-environment node
 */
import { isEmphasizedWord } from '@seerial/domain';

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
