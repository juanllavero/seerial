import {
  episodeKey,
  matchReplacements,
} from '@/api/v1/libraries/application/services/replacementMatching';

const file = (path: string, extra = {}) => ({ path, ...extra });
const paths = (...names: string[]) => names.map((name) => file(name));

describe('episodeKey', () => {
  it.each([
    ['Show S01E02 1080p.mkv', '1:2'],
    ['show.s1.e2.mp4', '1:2'],
    ['Show - 1x02.avi', '1:2'],
    ['Show S01E01E02.mkv', '1:1,2'],
    ['Show 1920x1080.mkv', null],
    ['Making of.mkv', null],
  ])('%s', (name, key) => {
    expect(episodeKey(name)).toBe(key);
  });
});

describe('matchReplacements', () => {
  it('pairs a change of format', () => {
    expect(matchReplacements('album', paths('d/01 Intro.mp3'), paths('d/01 Intro.flac'))).toEqual([
      { from: 'd/01 Intro.mp3', to: 'd/01 Intro.flac' },
    ]);
  });

  it('pairs a renamed file by size and time', () => {
    const stats = { size: 100, modifiedAt: 5000 };
    expect(
      matchReplacements('playlist', [file('d/a.mp3', stats)], [file('d/zzz.mp3', stats)]),
    ).toEqual([{ from: 'd/a.mp3', to: 'd/zzz.mp3' }]);
  });

  it('pairs the tracks of an album by disc and track number', () => {
    expect(
      matchReplacements(
        'album',
        [file('d/a.mp3', { trackNumber: 1 }), file('d/b.mp3', { trackNumber: 2 })],
        [file('d/y.flac', { trackNumber: 2 }), file('d/x.flac', { trackNumber: 1 })],
      ),
    ).toEqual([
      { from: 'd/a.mp3', to: 'd/x.flac' },
      { from: 'd/b.mp3', to: 'd/y.flac' },
    ]);
  });

  it('does not pair the same track number of different discs', () => {
    expect(
      matchReplacements(
        'album',
        [file('d/a.mp3', { trackNumber: 1, discNumber: 1 })],
        [file('d/x.flac', { trackNumber: 1, discNumber: 2 })],
      ),
    ).toEqual([]);
  });

  it('does not use track numbers in a playlist, whose songs come from different albums', () => {
    expect(
      matchReplacements(
        'playlist',
        [file('d/a.mp3', { trackNumber: 1, title: 'One' })],
        [file('d/x.mp3', { trackNumber: 1, title: 'Another' })],
      ),
    ).toEqual([]);
  });

  it('pairs another version of a song of a playlist by its title', () => {
    expect(
      matchReplacements(
        'playlist',
        [file('d/a.mp3', { title: 'Canción' })],
        [file('d/x.flac', { title: 'Cancion (2011 Remaster)' })],
      ),
    ).toEqual([{ from: 'd/a.mp3', to: 'd/x.flac' }]);
  });

  it('pairs nothing when two new files fit the same old one', () => {
    expect(
      matchReplacements(
        'playlist',
        [file('d/a.mp3', { title: 'Song' })],
        [file('d/x.flac', { title: 'Song' }), file('d/y.flac', { title: 'Song (Live)' })],
      ),
    ).toEqual([]);
  });

  it('pairs episodes by their number', () => {
    expect(
      matchReplacements(
        'episode',
        paths('d/Show S01E01 720p.mkv', 'd/Show S01E02 720p.mkv'),
        paths('d/show.s01e02.2160p.mkv', 'd/show.s01e01.2160p.mkv'),
      ),
    ).toEqual([
      { from: 'd/Show S01E01 720p.mkv', to: 'd/show.s01e01.2160p.mkv' },
      { from: 'd/Show S01E02 720p.mkv', to: 'd/show.s01e02.2160p.mkv' },
    ]);
  });

  it('does not give the history of an episode to another one', () => {
    expect(matchReplacements('episode', paths('d/S01E01.mkv'), paths('d/S01E02.mkv'))).toEqual([]);
  });

  it('pairs the only video of a movie whatever its name', () => {
    expect(matchReplacements('movie', paths('d/old rip.avi'), paths('d/UHD.mkv'))).toEqual([
      { from: 'd/old rip.avi', to: 'd/UHD.mkv' },
    ]);
  });

  it('does not guess between several videos of a movie', () => {
    expect(matchReplacements('movie', paths('d/a.mkv', 'd/b.mkv'), paths('d/c.mkv'))).toEqual([]);
  });

  it('does not pair different movies loose in the root of a library', () => {
    expect(matchReplacements('loose-movie', paths('r/Alien.mkv'), paths('r/Heat.mkv'))).toEqual([]);
  });
});
