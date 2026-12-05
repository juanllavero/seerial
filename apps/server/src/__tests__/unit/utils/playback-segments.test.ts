/**
 * @jest-environment node
 */
import { findEndingStart, getPlaybackSegmentState, type MediaSegments } from '@seerial/domain';

const DURATION = 2700; // 45 min

function segments(overrides: Partial<MediaSegments>): MediaSegments {
  return { intro: [], recap: [], credits: [], preview: [], ...overrides };
}

describe('playback segments', () => {
  it('without segment data offers the next episode 90 seconds before the end', () => {
    expect(getPlaybackSegmentState(null, DURATION - 91, DURATION)).toEqual({
      skip: null,
      showNextEpisode: false,
    });
    expect(getPlaybackSegmentState(null, DURATION - 90, DURATION).showNextEpisode).toBe(true);
  });

  it('offers to skip the intro and the recap while they play', () => {
    const data = segments({ recap: [{ start: 0, end: 60 }], intro: [{ start: 70, end: 160 }] });

    expect(getPlaybackSegmentState(data, 10, DURATION).skip).toEqual({ kind: 'recap', to: 60 });
    expect(getPlaybackSegmentState(data, 65, DURATION).skip).toBeNull();
    expect(getPlaybackSegmentState(data, 100, DURATION).skip).toEqual({ kind: 'intro', to: 160 });
    // Not in the last second, where it would only flash
    expect(getPlaybackSegmentState(data, 159.5, DURATION).skip).toBeNull();
  });

  it('offers the next episode when the credits that end the video start', () => {
    const data = segments({ credits: [{ start: 2500, end: null }] });

    expect(findEndingStart(data, DURATION)).toBe(2500);
    expect(getPlaybackSegmentState(data, 2499, DURATION).showNextEpisode).toBe(false);
    expect(getPlaybackSegmentState(data, 2500, DURATION)).toEqual({
      skip: null,
      showNextEpisode: true,
    });
  });

  it('treats credits followed only by the preview of the next episode as the ending', () => {
    const data = segments({
      credits: [{ start: 2500, end: 2590 }],
      preview: [{ start: 2600, end: 2690 }],
    });

    expect(findEndingStart(data, DURATION)).toBe(2500);
    expect(getPlaybackSegmentState(data, 2550, DURATION)).toEqual({
      skip: null,
      showNextEpisode: true,
    });
  });

  it('offers to skip credits followed by more content, and the next episode only at the end', () => {
    const data = segments({ credits: [{ start: 2300, end: 2500 }] });

    expect(findEndingStart(data, DURATION)).toBeNull();
    expect(getPlaybackSegmentState(data, 2400, DURATION)).toEqual({
      skip: { kind: 'credits', to: 2500 },
      showNextEpisode: false,
    });
    expect(getPlaybackSegmentState(data, DURATION - 60, DURATION).showNextEpisode).toBe(false);
    expect(getPlaybackSegmentState(data, DURATION - 10, DURATION).showNextEpisode).toBe(true);
  });

  it('skips mid-credits but not the credits that end the video', () => {
    const data = segments({
      credits: [
        { start: 2300, end: 2400 },
        { start: 2450, end: null },
      ],
    });

    expect(getPlaybackSegmentState(data, 2350, DURATION)).toEqual({
      skip: { kind: 'credits', to: 2400 },
      showNextEpisode: false,
    });
    expect(getPlaybackSegmentState(data, 2460, DURATION)).toEqual({
      skip: null,
      showNextEpisode: true,
    });
  });

  it('only offers the next episode near the end when the data has no credits', () => {
    const data = segments({ intro: [{ start: 0, end: 90 }] });

    expect(getPlaybackSegmentState(data, DURATION - 91, DURATION).showNextEpisode).toBe(false);
    expect(getPlaybackSegmentState(data, DURATION - 90, DURATION).showNextEpisode).toBe(true);
  });
});
