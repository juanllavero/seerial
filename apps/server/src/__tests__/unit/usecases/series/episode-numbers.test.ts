import path from 'node:path';
import {
  seasonsFromFolders,
  stripReleaseTags,
} from '@/api/v1/series/application/utils/episodeNumbers';
import { matchMergedSeason } from '@/api/v1/series/application/utils/matchMergedSeason';

describe('release tags in file names', () => {
  it.each([
    ['[BB] Suzumiya Haruhi 01 [BDrip 720p] [5D95DAAD]', 'Suzumiya Haruhi 01'],
    ['Show 05 (BD 1080p x265 10bit)', 'Show 05'],
    ['[Group][Show][07][1080p]', '[07]'],
    ['Show [Ep 05] 1920x1080', 'Show [Ep 05]'],
  ])('removes them from %s', (name, expected) => {
    expect(stripReleaseTags(name)).toBe(expected);
  });
});

describe('season of the folder', () => {
  const parse = (name: string): [number] => [Number(name.split('-')[1])];
  const file = (folder: string, name: string) => path.join('Show', folder, `${name}.mkv`);

  it('is the one of files numbered from 1 in a later season', () => {
    const files = [file('S02', 'a - 1'), file('S02', 'a - 2'), file('Specials', 'a - 1')];

    expect([...seasonsFromFolders(files, parse).values()]).toEqual([2, 2, 0]);
  });

  it('is not used with absolute numbers nor in the first season', () => {
    const files = [file('S01', 'a - 1'), file('S02', 'a - 53')];

    expect(seasonsFromFolders(files, parse).size).toBe(0);
  });
});

describe('seasons that TMDb lists as one', () => {
  // 12 weekly episodes, a break of months and 12 more
  const day = (index: number) =>
    new Date(Date.UTC(2023, 0, 1 + index * 7 + (index >= 12 ? 200 : 0))).toISOString().slice(0, 10);
  const only = [
    {
      season_number: 1,
      episodes: Array.from({ length: 24 }, (_, i) => ({ episode_number: i + 1, air_date: day(i) })),
    },
  ];
  const numbers = (count: number, season = 1) =>
    Array.from({ length: count }, (_, i) => ({ season, episode: i + 1 }));

  it('counts the episodes of the previous season', () => {
    const match = matchMergedSeason(only, numbers(12), { season: 2, episode: 1 });

    expect(match?.episode_number).toBe(13);
  });

  it('keeps a number that already counts from the beginning', () => {
    const match = matchMergedSeason(only, numbers(12), { season: 2, episode: 14 });

    expect(match?.episode_number).toBe(14);
  });

  it.each([
    ['there is no previous season', []],
    ['the previous season is not complete', numbers(10)],
  ])('does not guess when %s', (_case, files) => {
    expect(matchMergedSeason(only, files, { season: 2, episode: 1 })).toBeNull();
  });
});
