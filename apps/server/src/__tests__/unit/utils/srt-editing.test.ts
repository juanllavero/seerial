/**
 * @jest-environment node
 */
import { cueProblem, cutCue, type EditCue, gapAt, joinCues } from '@seerial/domain';

const cue = (text: string, start: number | null, end: number | null): EditCue => ({
  text,
  start,
  end,
});

describe('editing subtitles', () => {
  it('warns about the ones that cover the next one or cannot be read in time', () => {
    const cues = [
      cue('Hello there', 1, 3.5),
      cue('How are you doing', 3, 5),
      cue('This one has far too many letters to be read', 6, 6.5),
      cue('Pending', null, null),
    ];
    expect(cues.map((_, i) => cueProblem(cues, i))).toEqual(['overlap', null, 'fast', null]);
  });

  it('gives a new one the moment on screen only when there is room', () => {
    const cues = [cue('One', 1, 2), cue('Two', 5, 6)];
    expect(gapAt(cues, 1, 3)).toBe(3);
    expect(gapAt(cues, 1, 1.5)).toBeNull();
    expect(gapAt(cues, 1, 4.9)).toBeNull();
    expect(gapAt(cues, 2, 9)).toBe(9);
  });

  it('cuts one in two, sharing its words out by time, and leaves the others alone', () => {
    const cues = [cue('one two three four', 0, 4), cue('Next', 5, 6)];
    const next = cutCue(cues, 0, 1);
    expect(next.slice(0, 2)).toEqual([cue('one', 0, 1), cue('two three four', 1, 4)]);
    expect(next[2]).toBe(cues[1]);
    // Two rows are cut between them, wherever the video is
    expect(cutCue([cue('- Yes.\n- Oh no.', 0, 4)], 0, 1).map((c) => c.text)).toEqual([
      '- Yes.',
      '- Oh no.',
    ]);
    // Outside of the line, or with one word, there is nothing to cut
    expect(cutCue(cues, 0, 4.5)).toBe(cues);
    expect(cutCue(cues, 1, 5.5)).toBe(cues);
  });

  it('joins one with the next', () => {
    expect(joinCues([cue('One', 1, 2), cue('Two', 3, 4)], 0)).toEqual([cue('One\nTwo', 1, 4)]);
  });
});
