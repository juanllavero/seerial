import path from 'node:path';

jest.mock('@/utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), child: jest.fn() },
}));
jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({}));

import { scoreMovie } from '@/api/v1/movies/application/services/movieMatching';
import { ScanMovieUseCase } from '@/api/v1/movies/application/usecases/ScanMovieUseCase';

const detect = async (names: string[]) => {
  const files = {
    getFilesInFolder: async () => names.map((name) => ({ name })),
    isFolder: async () => false,
    isVideoFile: () => true,
  };
  const useCase = new ScanMovieUseCase(
    files as never,
    ...([] as unknown as [never, never, never, never, never, never]),
  );
  return (
    useCase as unknown as {
      detectMovieFiles(root: string): Promise<{ mainFiles: string[]; extraFiles: string[] }>;
    }
  ).detectMovieFiles('Movie');
};

describe('clips next to a movie', () => {
  it('are extras, not versions of it', async () => {
    const { mainFiles, extraFiles } = await detect([
      'Movie.mkv',
      'Movie-short.mp4',
      'Movie-behindthescenes.mkv',
      'menu.m2ts',
    ]);

    expect(mainFiles).toEqual([path.join('Movie', 'Movie.mkv')]);
    expect(extraFiles).toHaveLength(3);
  });

  it('does not leave a movie without its only file', async () => {
    expect((await detect(['Menu.mkv'])).mainFiles).toEqual([path.join('Movie', 'Menu.mkv')]);
  });
});

it('takes the movie with a subtitle of the year of the folder', () => {
  const query = { names: ['Star Trek'], year: '2016', runtime: 122 };
  const reboot = { title: 'Star Trek', release_date: '2009-05-06', runtime: 127, vote_count: 9000 };
  const sequel = {
    title: 'Star Trek: Más allá',
    release_date: '2016-07-21',
    runtime: 122,
    vote_count: 6000,
  };

  expect(scoreMovie(query, sequel)).toBeGreaterThan(scoreMovie(query, reboot));
});
