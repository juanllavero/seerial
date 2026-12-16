import 'reflect-metadata';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { LibrariesRepositoryImpl } from '@/api/v1/libraries/infrastructure/persistence/repositories/LibrariesRepositoryImpl';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

type QualityLoader = {
  loadAudioQualities(libraryId?: string): Promise<Map<string, string>>;
};

beforeAll(async () => {
  DatabaseManager.dataSource = await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

describe('audio quality of albums and collections', () => {
  const loader = () => new LibrariesRepositoryImpl() as unknown as QualityLoader;

  beforeEach(async () => {
    await clearAllTables(await getTestDataSource());

    await LibraryModel.save({
      id: 'music',
      name: 'Music',
      type: LibraryTypes.MUSIC,
      language: 'en',
      folders: [],
      order: 0,
      hidden: false,
    });
    await CollectionModel.save({ id: 'floyd', title: 'Pink Floyd' });

    const album = (id: string, collectionId: string | null) =>
      AlbumModel.save({ id, libraryId: 'music', collectionId, title: id, folder: `/${id}` });
    await album('wall', 'floyd');
    await album('animals', 'floyd');
    await album('mp3s', null);
    await album('unscanned', null);

    const song = (id: string, albumId: string, audioQuality: SongModel['audioQuality']) =>
      SongModel.save({ id, albumId, audioQuality, title: id, fileSrc: `/${id}`, artists: [] });
    await song('s1', 'wall', 'lossless');
    await song('s2', 'wall', 'hi-res');
    await song('s3', 'animals', 'lossless');
    await song('s4', 'animals', 'lossy');
    await song('s5', 'mp3s', 'lossy');
    await song('s6', 'unscanned', null);
  });

  it('gives each album the quality of its best song', async () => {
    expect(Object.fromEntries(await loader().loadAudioQualities())).toEqual({
      wall: 'hi-res',
      animals: 'lossless',
    });
  });

  it('gives each collection the quality of its best song', async () => {
    expect(Object.fromEntries(await loader().loadAudioQualities('music'))).toEqual({
      floyd: 'hi-res',
    });
  });
});
