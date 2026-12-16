import 'reflect-metadata';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { SongsRepositoryImpl } from '@/api/v1/songs/infrastructure/persistence/repositories/SongsRepositoryImpl';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

const repo = new SongsRepositoryImpl();
const order = ['/concerts/osaka.mkv|60', '/concerts/tokyo.mkv|120.5', '/extras/single.mkv|'];

beforeAll(async () => {
  await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

beforeEach(async () => {
  await clearAllTables(await getTestDataSource());
  await LibraryModel.save({
    id: 'lib-1',
    name: 'Music',
    type: LibraryTypes.MUSIC,
    language: 'en',
    folders: [],
    order: 0,
    hidden: false,
  });
  await AlbumModel.save({ id: 'album-1', libraryId: 'lib-1', title: 'Album', folder: '/music' });
  await SongModel.save([
    { id: 'song-1', albumId: 'album-1', fileSrc: '/music/one.mp3', title: 'One' },
    { id: 'song-2', albumId: 'album-1', fileSrc: '/music/two.mp3', title: 'Two' },
  ]);
});

describe('Saved order of the live versions of a song', () => {
  it('is read back as it was saved, only for the songs that have one', async () => {
    await repo.setLiveVersionOrder('song-1', order);

    expect(await repo.findLiveVersionOrders(['song-1', 'song-2'])).toEqual(
      new Map([['song-1', order]]),
    );
  });

  it('survives other updates of the song, such as a rescan', async () => {
    await repo.setLiveVersionOrder('song-1', order);
    await repo.update('song-1', { title: 'One (Remastered)' });

    expect((await repo.findLiveVersionOrders(['song-1'])).get('song-1')).toEqual(order);
  });

  it('is not part of the song as the rest of the app reads it', async () => {
    await repo.setLiveVersionOrder('song-1', order);

    expect((await repo.findById('song-1')) as object).toHaveProperty('liveVersionOrder', undefined);
  });

  // Existing databases get the column from `DatabaseManager`, by this name
  it('is stored in the column that is added to existing databases', async () => {
    const columns: { name: string }[] = await (await getTestDataSource()).query(
      `PRAGMA table_info("Song")`,
    );
    expect(columns.map(({ name }) => name)).toContain('live_version_order');
  });

  it('cannot be set on a song that does not exist', async () => {
    await expect(repo.setLiveVersionOrder('ghost', order)).rejects.toThrow();
  });
});
