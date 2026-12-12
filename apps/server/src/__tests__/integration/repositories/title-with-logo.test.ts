import 'reflect-metadata';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

beforeAll(async () => {
  await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

beforeEach(async () => {
  await clearAllTables(await getTestDataSource());
  await LibraryModel.save({
    id: 'lib',
    name: 'Library',
    type: LibraryTypes.MOVIES,
    language: 'en',
    folders: [],
    order: 0,
    hidden: false,
  });
});

const addMovie = (id: string, extra: Partial<MovieModel> = {}) =>
  MovieModel.save({ id, libraryId: 'lib', folder: `/${id}`, ...extra } as MovieModel);

const effective = async (id: string) =>
  Boolean((await MovieModel.findOneByOrFail({ id })).titleWithLogo);

describe('title next to the logo', () => {
  it('is off by default', async () => {
    await addMovie('m');
    expect(await effective('m')).toBe(false);
  });

  it('follows the collection of the movie', async () => {
    await CollectionModel.save({ id: 'c', title: 'Saga', showTitlesWithLogo: true } as CollectionModel);
    await addMovie('m', { collectionId: 'c' });
    await addMovie('alone');

    expect(await effective('m')).toBe(true);
    expect(await effective('alone')).toBe(false);
  });

  it('lets the movie choose against its collection', async () => {
    await CollectionModel.save({ id: 'c', title: 'Saga', showTitlesWithLogo: true } as CollectionModel);
    await CollectionModel.save({ id: 'd', title: 'Other' } as CollectionModel);
    await addMovie('off', { collectionId: 'c', showTitleWithLogo: false });
    await addMovie('on', { collectionId: 'd', showTitleWithLogo: true });

    expect(await effective('off')).toBe(false);
    expect(await effective('on')).toBe(true);
  });
});
