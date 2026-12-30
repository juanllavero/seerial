import 'reflect-metadata';
import { EpisodeModel } from '@/api/v1/episodes/infrastructure/persistence/models/EpisodeModel';
import { moveSeriesFolder } from '@/api/v1/libraries/application/services/moveSeriesFolder';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import { LibraryTypes } from '@/data/interfaces/Media';
import { closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

afterAll(async () => {
  await closeTestDataSource();
});

it('points every path of a series to its new folder, keeping the ids', async () => {
  await getTestDataSource();
  const from = 'H:\\Anime\\Dragon Ball Z';
  const to = 'H:\\Anime\\Dragon Ball\\Dragon Ball Z';

  const library = await LibraryModel.save({
    id: 'lib',
    name: 'Anime',
    type: LibraryTypes.SHOWS,
    language: 'es',
    folders: [],
    order: 0,
    hidden: false,
  });
  const series = await SeriesModel.save({
    id: 'series',
    libraryId: library.id,
    folder: from,
    coverSrc: `${from}\\poster.jpg`,
    logoSrc: 'https://image.tmdb.org/logo.png',
  });
  const season = await SeasonModel.save({
    id: 'season',
    seriesId: series.id,
    seasonNumber: 1,
    backgroundSrc: `${from}\\season01-background.jpg`,
  });
  const episode = await EpisodeModel.save({ id: 'episode', seasonId: season.id, episodeNumber: 1 });
  const video = await VideoModel.save({
    id: 'video',
    episodeId: episode.id,
    fileSrc: `${from}\\S01\\01.mkv`,
  });

  await moveSeriesFolder(series.id, from, to);

  await expect(SeriesModel.findOneBy({ id: series.id })).resolves.toMatchObject({
    folder: to,
    coverSrc: `${to}\\poster.jpg`,
    logoSrc: 'https://image.tmdb.org/logo.png',
  });
  await expect(SeasonModel.findOneBy({ id: season.id })).resolves.toMatchObject({
    backgroundSrc: `${to}\\season01-background.jpg`,
  });
  await expect(VideoModel.findOneBy({ id: video.id })).resolves.toMatchObject({
    fileSrc: `${to}\\S01\\01.mkv`,
  });
});
