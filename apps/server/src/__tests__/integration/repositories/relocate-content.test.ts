import 'reflect-metadata';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { EpisodeModel } from '@/api/v1/episodes/infrastructure/persistence/models/EpisodeModel';
import { relocateContent } from '@/api/v1/libraries/application/services/relocateContent';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));
jest.mock('@/api/v1/shared/infrastructure/services/artwork/contentArtwork', () => ({
  syncContentImages: jest.fn(),
}));

const disk = {
  isFile: async (value: string) => fs.existsSync(value) && fs.statSync(value).isFile(),
  isFolder: async (value: string) => fs.existsSync(value) && fs.statSync(value).isDirectory(),
  isVideoFile: (value: string) => value.endsWith('.mkv'),
  isAudioFile: (value: string) => value.endsWith('.flac'),
  getFilesInFolder: async (value: string) => fs.readdirSync(value, { withFileTypes: true }),
};

let base: string;
const at = (...parts: string[]) => path.join(base, ...parts);
let contents = 0;
/** A file of its own size, as real ones are */
const create = (file: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'x'.repeat(++contents));
  const stats = fs.statSync(file);
  return { fileSize: stats.size, fileModifiedAt: Math.floor(stats.mtimeMs) };
};
const move = (from: string, to: string) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.renameSync(from, to);
};

beforeEach(async () => {
  await clearAllTables(await getTestDataSource());
  base = fs.mkdtempSync(path.join(os.tmpdir(), 'relocate-'));
});
afterEach(() => fs.rmSync(base, { recursive: true, force: true }));
afterAll(async () => {
  await closeTestDataSource();
});

async function createLibrary(type: LibraryTypes, folders: string[]) {
  for (const folder of folders) fs.mkdirSync(folder, { recursive: true });
  return LibraryModel.save({
    id: 'lib',
    name: 'Library',
    type,
    language: 'es',
    folders,
    order: 0,
    hidden: false,
    analyzedFiles: {},
    analyzedFolders: {},
  });
}

const relocate = async (library: LibraryModel, folders = library.folders) => {
  await LibraryModel.update(library.id, { folders });
  const current = await LibraryModel.findOneByOrFail({ id: library.id });
  await relocateContent(disk as never, current as never, folders);
  return LibraryModel.findOneByOrFail({ id: library.id });
};

const collectionTitle = async (id: string | null) =>
  id ? (await CollectionModel.findOneBy({ id }))?.title : null;

it('keeps a series moved into a collection folder, to another drive and out of it', async () => {
  const oldDrive = at('Z');
  const newDrive = at('H');
  const library = await createLibrary(LibraryTypes.SHOWS, [oldDrive]);
  const original = path.join(oldDrive, 'DBZ');
  const file = path.join(original, 'S01', '01.mkv');
  const fingerprint = create(file);
  await SeriesModel.save({
    id: 'series',
    libraryId: 'lib',
    folder: original,
    coverSrc: path.join(original, 'poster.jpg'),
    logoSrc: 'https://image.tmdb.org/logo.png',
  });
  await SeasonModel.save({ id: 'season', seriesId: 'series', seasonNumber: 1 });
  await EpisodeModel.save({ id: 'episode', seasonId: 'season', episodeNumber: 1 });
  await VideoModel.save({ id: 'video', episodeId: 'episode', fileSrc: file, ...fingerprint });
  await LibraryModel.update('lib', {
    analyzedFiles: { [file]: 'episode' },
    analyzedFolders: { [original]: 'series' },
  });

  const grouped = path.join(newDrive, 'Dragon Ball', 'DBZ');
  move(original, grouped);
  let saved = await relocate(library, [newDrive]);

  let series = await SeriesModel.findOneByOrFail({ id: 'series' });
  expect(series).toMatchObject({
    folder: grouped,
    coverSrc: path.join(grouped, 'poster.jpg'),
    logoSrc: 'https://image.tmdb.org/logo.png',
  });
  expect(saved.analyzedFolders).toEqual({ [grouped]: 'series' });
  expect(saved.analyzedFiles).toEqual({ [path.join(grouped, 'S01', '01.mkv')]: 'episode' });
  expect((await VideoModel.findOneByOrFail({ id: 'video' })).fileSrc).toBe(
    path.join(grouped, 'S01', '01.mkv'),
  );
  expect(await collectionTitle(series.collectionId)).toBe('Dragon Ball');

  // Out of the collection, and with another name
  const alone = path.join(newDrive, 'Dragon Ball Z');
  move(grouped, alone);
  saved = await relocate(saved);

  series = await SeriesModel.findOneByOrFail({ id: 'series' });
  expect(series.folder).toBe(alone);
  expect(series.collectionId).toBeNull();
  expect(saved.analyzedFolders).toEqual({ [alone]: 'series' });
});

it('keeps movies moved between collection folders and out of their own folder', async () => {
  const root = at('Movies');
  const library = await createLibrary(LibraryTypes.MOVIES, [root]);
  const folder = path.join(root, 'Alien');
  const file = path.join(folder, 'Alien.mkv');
  const fingerprint = create(file);
  await MovieModel.save({ id: 'movie', libraryId: 'lib', folder });
  await VideoModel.save({ id: 'video', movieId: 'movie', fileSrc: file, ...fingerprint });
  // As older versions saved it, with mixed separators
  const mixed = `${folder}/Alien.mkv`;
  await VideoModel.update('video', { fileSrc: mixed });
  await LibraryModel.update('lib', {
    analyzedFiles: { [mixed]: 'video' },
    analyzedFolders: { [folder]: 'movie' },
  });

  const grouped = path.join(root, 'Saga', 'Alien');
  move(folder, grouped);
  let saved = await relocate(library);

  let movie = await MovieModel.findOneByOrFail({ id: 'movie' });
  expect(movie.folder).toBe(grouped);
  expect(await collectionTitle(movie.collectionId)).toBe('Saga');
  expect(saved.analyzedFiles).toEqual({ [path.join(grouped, 'Alien.mkv')]: 'video' });

  const loose = path.join(root, 'Alien.mkv');
  move(path.join(grouped, 'Alien.mkv'), loose);
  fs.rmdirSync(grouped);
  saved = await relocate(saved);

  movie = await MovieModel.findOneByOrFail({ id: 'movie' });
  expect(movie.folder).toBe(loose);
  expect(movie.collectionId).toBeNull();
  expect(saved.analyzedFolders).toEqual({ [loose]: 'movie' });
});

it('keeps an album and its songs moved to another drive, inside a collection folder', async () => {
  const oldDrive = at('Z');
  const newDrive = at('H');
  const library = await createLibrary(LibraryTypes.MUSIC, [oldDrive]);
  const folder = path.join(oldDrive, 'Discovery');
  const file = path.join(folder, '01.flac');
  const fingerprint = create(file);
  await AlbumModel.save({
    id: 'album',
    libraryId: 'lib',
    title: 'Discovery',
    folder,
    coverSrc: path.join(folder, 'cover.jpg'),
  });
  await SongModel.save({
    id: 'song',
    albumId: 'album',
    title: 'One',
    fileSrc: file,
    ...fingerprint,
  });
  await LibraryModel.update('lib', { analyzedFiles: { [file]: 'song' } });

  const grouped = path.join(newDrive, 'Daft Punk', 'Discovery');
  move(folder, grouped);
  const saved = await relocate(library, [newDrive]);

  const album = await AlbumModel.findOneByOrFail({ id: 'album' });
  expect(album).toMatchObject({ folder: grouped, coverSrc: path.join(grouped, 'cover.jpg') });
  expect(await collectionTitle(album.collectionId)).toBe('Daft Punk');
  expect((await SongModel.findOneByOrFail({ id: 'song' })).fileSrc).toBe(
    path.join(grouped, '01.flac'),
  );
  expect(saved.analyzedFiles).toEqual({ [path.join(grouped, '01.flac')]: 'song' });
});

it('leaves alone what is in a disconnected drive', async () => {
  const drive = at('Z');
  const other = at('H');
  const library = await createLibrary(LibraryTypes.MOVIES, [drive, other]);
  const file = path.join(drive, 'A', 'a.mkv');
  const fingerprint = create(file);
  await VideoModel.save({ id: 'video', fileSrc: file, ...fingerprint });
  await LibraryModel.update('lib', { analyzedFiles: { [file]: 'video' } });
  // A copy in the other drive, with the first one disconnected
  fs.cpSync(drive, other, { recursive: true, preserveTimestamps: true });
  fs.rmSync(drive, { recursive: true });

  const current = await LibraryModel.findOneByOrFail({ id: library.id });
  await relocateContent(disk as never, current as never, [other]);

  expect((await VideoModel.findOneByOrFail({ id: 'video' })).fileSrc).toBe(file);
});
