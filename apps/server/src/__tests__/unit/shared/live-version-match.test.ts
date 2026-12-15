import {
  type LiveSource,
  matchLiveVersions,
} from '@/api/v1/shared/infrastructure/services/liveVersionMatch';

const concert = (overrides: Partial<LiveSource> = {}): LiveSource => ({
  src: '/movies/concert.mkv',
  title: 'Budokan 2019',
  year: 2019,
  wholeFileMatches: false,
  duration: 600,
  chapters: [
    { title: 'Opening', time: 0 },
    { title: '01. Hologram (Live)', time: 60 },
    { title: '02 - Time After Time', time: 200 },
    { title: 'MC', time: 400 },
  ],
  ...overrides,
});

describe('matchLiveVersions', () => {
  it('takes the chapter of a song as a part of the video, until the next chapter', () => {
    const [match] = matchLiveVersions([{ id: 's1', title: 'Hologram' }], [concert()]);

    expect(match).toMatchObject({
      songId: 's1',
      chapter: { title: '01. Hologram (Live)', start: 60, end: 200 },
    });
  });

  it('ends the last chapter with the video', () => {
    const [match] = matchLiveVersions(
      [{ id: 's1', title: 'Time After Time' }],
      [concert({ chapters: [{ title: 'Time After Time', time: 500 }] })],
    );

    expect(match.chapter).toMatchObject({ start: 500, end: 600 });
  });

  it('finds the song by the title of its file when the chapters use that one', () => {
    const matches = matchLiveVersions(
      [{ id: 's1', title: 'Hologram', originalTitle: 'ホログラム' }],
      [concert({ chapters: [{ title: 'ホログラム', time: 0 }] })],
    );

    expect(matches).toHaveLength(1);
  });

  it('gives a chapter to the longer title when one song is inside the other', () => {
    const matches = matchLiveVersions(
      [
        { id: 'short', title: 'Time' },
        { id: 'long', title: 'Time After Time' },
      ],
      [concert()],
    );

    expect(matches.map((match) => match.songId)).toEqual(['long']);
  });

  it('takes a whole video named after the song, if no chapter has it', () => {
    const live = concert({ wholeFileMatches: true, title: 'Hologram at Budokan', chapters: [] });

    expect(matchLiveVersions([{ id: 's1', title: 'Hologram' }], [live])).toEqual([
      { songId: 's1', source: live },
    ]);
  });

  it('does not take the whole movie of a collection for a song', () => {
    const movie = concert({ title: 'Hologram: the movie', chapters: [] });

    expect(matchLiveVersions([{ id: 's1', title: 'Hologram' }], [movie])).toEqual([]);
  });
});
