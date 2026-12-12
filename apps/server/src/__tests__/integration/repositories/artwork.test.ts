/** biome-ignore-all lint/style/noNonNullAssertion: <Test file> */
import 'reflect-metadata';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { artworkService } from '@/api/v1/shared/infrastructure/services/artwork/ArtworkService';
import { applyUserImages, setLocalImage } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { migrateArtwork } from '@/api/v1/shared/infrastructure/services/artwork/migrateArtwork';
import { migrateThemeMedia } from '@/api/v1/shared/infrastructure/services/artwork/migrateThemeMedia';
import {
  commitThemeMedia,
  findThemeMedia,
  temporaryStem,
  themeMediaSlot,
} from '@/api/v1/shared/infrastructure/services/artwork/themeMedia';
import { isThemeVideoFile } from '@/api/v1/shared/infrastructure/services/artwork/themeFileNames';
import { simplifyOnlySeasonBackground } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { LibraryTypes } from '@/data/interfaces/Media';
import { downloadImage } from '@/utils/downloadImage';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

let appData = '';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  fileSystemService: {
    getExternalPath: (relative: string) => require('node:path').join(appData, relative),
    deleteFolder: (folder: string) =>
      require('node:fs').rmSync(folder, { recursive: true, force: true }),
  },
}));
jest.mock('@/utils/downloadImage', () => ({
  downloadImage: jest.fn(),
  isRemoteUrl: (value: string) => value.startsWith('http'),
}));

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const download = downloadImage as jest.Mock;
const REMOTE = 'https://image.tmdb.org/t/p/original/new.jpg';

let root = '';

const write = (file: string, content: Buffer = JPG) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};
const list = (folder: string) => (fs.existsSync(folder) ? fs.readdirSync(folder).sort() : []);

const addMovie = (id: string, folder: string, extra: Partial<MovieModel> = {}) =>
  MovieModel.save({ id, libraryId: 'lib', folder, ...extra } as MovieModel);

beforeAll(async () => {
  await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

beforeEach(async () => {
  await clearAllTables(await getTestDataSource());
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'artwork-'));
  appData = path.join(temporary, 'app');
  root = path.join(temporary, 'library');
  fs.mkdirSync(root, { recursive: true });
  await LibraryModel.save({
    id: 'lib',
    name: 'Library',
    type: LibraryTypes.MOVIES,
    language: 'en',
    folders: [root],
    order: 0,
    hidden: false,
  });
  download.mockReset();
  download.mockImplementation(async (_url: string, destination: string) => {
    fs.writeFileSync(destination, JPG);
  });
});

describe('synchronization (scans)', () => {
  it('saves the internet images next to the movie', async () => {
    const folder = path.join(root, 'Akira');
    fs.mkdirSync(folder);
    const movie = { id: 'm', folder, coverSrc: REMOTE };

    await artworkService.sync('movie', movie);

    expect(movie.coverSrc).toBe(path.join(folder, 'poster.jpg'));
    expect(list(folder)).toEqual(['poster.jpg']);
  });

  it('uses what the user has in local instead of the one of internet, without replacing it', async () => {
    const folder = path.join(root, 'Akira');
    const own = write(path.join(folder, 'poster.png'), PNG);
    const movie = { id: 'm', folder, coverSrc: REMOTE };

    await artworkService.sync('movie', movie);

    expect(movie.coverSrc).toBe(own);
    expect(download).not.toHaveBeenCalled();
    expect(fs.readFileSync(own)).toEqual(PNG);
  });

  it('does nothing when the folder is not reachable', async () => {
    const movie = { id: 'm', folder: path.join(root, 'unplugged'), coverSrc: REMOTE };

    await artworkService.sync('movie', movie);

    expect(movie.coverSrc).toBe(REMOTE);
    expect(download).not.toHaveBeenCalled();
  });

  it('keeps the images of a movie without folder in the application, found again by its path', async () => {
    const file = write(path.join(root, 'Paprika (2006).mkv'));
    const movie = { id: 'first', folder: file, coverSrc: REMOTE };

    await artworkService.sync('movie', movie);

    expect(movie.coverSrc.startsWith(appData)).toBe(true);
    expect(list(root)).toEqual(['Paprika (2006).mkv']);
    // Removed and added again, with another id
    expect(await artworkService.find('movie', { id: 'second', folder: file })).toEqual({
      coverSrc: movie.coverSrc,
    });
  });

  it('names the images of a season by its number, in the folder of the series', async () => {
    const folder = path.join(root, 'Show');
    fs.mkdirSync(folder);
    await SeriesModel.save({ id: 's', libraryId: 'lib', folder } as SeriesModel);
    const season = { id: 'x', seriesId: 's', seasonNumber: 1, backgroundSrc: REMOTE };

    await artworkService.sync('season', season);

    expect(season.backgroundSrc).toBe(path.join(folder, 'season01-background.jpg'));
  });
});

describe('SVG logos', () => {
  it('moves them like any other image, and rejects web pages', async () => {
    const folder = path.join(root, 'Akira');
    const svg = Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>');
    await addMovie('m', folder, { logoSrc: write(path.join(folder, 'media', 'logo.svg'), svg) });

    await migrateArtwork();

    expect(list(folder)).toEqual(['logo.svg', 'media']);
    download.mockImplementation(async (_url: string, destination: string) => {
      fs.writeFileSync(destination, '<!DOCTYPE html><html><svg></svg></html>');
    });
    await expect(applyUserImages('movie', 'm', { logoSrc: REMOTE })).rejects.toThrow();
    expect(list(folder)).toEqual(['logo.svg', 'media']);
  });
});

describe('collections', () => {
  const addCollection = async (folders: string[]) => {
    await CollectionModel.save({ id: 'c', title: 'Alien' } as CollectionModel);
    for (const [index, folder] of folders.entries()) {
      fs.mkdirSync(folder, { recursive: true });
      await addMovie(`m${index}`, folder, { collectionId: 'c' });
    }
  };

  it('uses the folder that only holds its items', async () => {
    await addCollection([path.join(root, 'Alien', 'Alien'), path.join(root, 'Alien', 'Aliens')]);

    expect((await artworkService.locate('collection', { id: 'c' }))!.folder).toBe(
      path.join(root, 'Alien'),
    );
  });

  it('uses the common folder when the items are in subfolders of it', async () => {
    const saga = path.join(root, 'Middle-Earth');
    await addCollection([path.join(saga, 'Hobbit', 'One'), path.join(saga, 'Rings', 'Two')]);

    expect((await artworkService.locate('collection', { id: 'c' }))!.folder).toBe(saga);
  });

  it('uses the application when the folder has other things or is a library folder', async () => {
    await addCollection([path.join(root, 'Alien', 'Alien')]);
    await addMovie('other', path.join(root, 'Alien', 'Not in the collection'));
    expect((await artworkService.locate('collection', { id: 'c' }))!.folder.startsWith(appData)).toBe(
      true,
    );

    await clearAllTables(await getTestDataSource());
    await LibraryModel.save({ id: 'lib', name: 'L', type: LibraryTypes.MOVIES, language: 'en', folders: [root], order: 0, hidden: false });
    await addCollection([path.join(root, 'Loose')]);
    expect((await artworkService.locate('collection', { id: 'c' }))!.folder.startsWith(appData)).toBe(
      true,
    );
  });

  it('saves the poster chosen in the web, which calls it coverSrc', async () => {
    await addCollection([path.join(root, 'Alien', 'Alien')]);

    const data = await applyUserImages('collection', 'c', { coverSrc: REMOTE });

    expect(data).toEqual({ posterSrc: path.join(root, 'Alien', 'poster.jpg') });
  });
});

describe('music posters of collections', () => {
  const addMusicCollection = async () => {
    await CollectionModel.save({ id: 'c', title: 'Ado' } as CollectionModel);
    const movies = path.join(root, 'Live', 'Ado');
    const albums = path.join(root, 'Music', 'Ado', 'Album');
    fs.mkdirSync(movies, { recursive: true });
    fs.mkdirSync(albums, { recursive: true });
    await addMovie('m', movies, { collectionId: 'c' });
    await AlbumModel.save({ id: 'a', libraryId: 'lib', folder: albums, collectionId: 'c' } as AlbumModel);
    return { movies, albums };
  };

  it('saves the poster chosen for the music in the folder of the albums and in its own column', async () => {
    const { albums } = await addMusicCollection();

    const data = await applyUserImages('collection', 'c', { coverSrc: REMOTE }, 'music');

    expect(data).toEqual({ musicPosterSrc: path.join(path.dirname(albums), 'poster.jpg') });
  });

  it('does not touch the poster of the videos', async () => {
    const { movies } = await addMusicCollection();

    const data = await applyUserImages('collection', 'c', { coverSrc: REMOTE });

    expect(data).toEqual({ posterSrc: path.join(path.dirname(movies), 'poster.jpg') });
  });

  it('stores an uploaded music poster in musicPosterSrc', async () => {
    const { albums } = await addMusicCollection();

    const file = await setLocalImage('collection', 'c', 'coverSrc', JPG, 'music');

    const saved = await CollectionModel.findOneByOrFail({ id: 'c' });
    expect(file).toBe(path.join(path.dirname(albums), 'poster.jpg'));
    expect(saved.musicPosterSrc).toBe(file);
    expect(saved.posterSrc || '').toBe('');
  });
});

describe('removing the logo', () => {
  it('keeps the logo removed when the user empties it, even with a logo in the folder', async () => {
    const folder = path.join(root, 'Akira');
    const logo = write(path.join(folder, 'logo.png'), PNG);
    await addMovie('m', folder, { logoSrc: logo });

    const data = await applyUserImages('movie', 'm', { logoSrc: '' });
    expect(data).toEqual({ logoSrc: '', logoHidden: true });
    await MovieModel.update({ id: 'm' }, data as object);

    const movie = await MovieModel.findOneByOrFail({ id: 'm' });
    expect(await artworkService.sync('movie', movie)).toEqual({});
  });

  it('does not hide the logo of a movie that had none', async () => {
    const folder = path.join(root, 'Akira');
    await addMovie('m', folder);

    expect(await applyUserImages('movie', 'm', { logoSrc: '' })).toEqual({ logoSrc: '' });
  });

  it('shows logos again when the user chooses one', async () => {
    const folder = path.join(root, 'Akira');
    fs.mkdirSync(folder, { recursive: true });
    await addMovie('m', folder, { logoHidden: true } as object);

    const data = await applyUserImages('movie', 'm', { logoSrc: REMOTE });
    expect(data).toMatchObject({ logoHidden: false });
  });
});

describe('user edits', () => {
  const setup = async () => {
    const folder = path.join(root, 'Akira');
    const poster = write(path.join(folder, 'poster.png'), PNG);
    await addMovie('m', folder, { coverSrc: poster });
    return { folder, poster };
  };

  it('replaces the previous image whatever its extension', async () => {
    const { folder } = await setup();

    const data = await applyUserImages('movie', 'm', { coverSrc: REMOTE });

    expect(data.coverSrc).toBe(path.join(folder, 'poster.jpg'));
    expect(list(folder)).toEqual(['poster.jpg']);
  });

  it('keeps the previous image when the new one cannot be downloaded', async () => {
    const { folder, poster } = await setup();
    download.mockRejectedValue(new Error('offline'));

    await expect(applyUserImages('movie', 'm', { coverSrc: REMOTE })).rejects.toThrow('offline');

    expect(list(folder)).toEqual(['poster.png']);
    expect(fs.readFileSync(poster)).toEqual(PNG);
  });

  it('keeps the previous image when what is downloaded is not an image', async () => {
    const { folder } = await setup();
    download.mockImplementation(async (_url: string, destination: string) => {
      fs.writeFileSync(destination, '<html>Not found</html>');
    });

    await expect(applyUserImages('movie', 'm', { coverSrc: REMOTE })).rejects.toThrow();

    expect(list(folder)).toEqual(['poster.png']);
  });

  it('does not touch the images that did not change', async () => {
    const { poster } = await setup();

    await applyUserImages('movie', 'm', { coverSrc: poster, name: 'Akira' });

    expect(download).not.toHaveBeenCalled();
    expect(fs.existsSync(poster)).toBe(true);
  });
});

describe('migration from the media folders', () => {
  const setup = async () => {
    const movie = path.join(root, 'Akira');
    const series = path.join(root, 'Show');
    await addMovie('m', movie, {
      coverSrc: write(path.join(movie, 'media', 'poster.jpg')),
      logoSrc: REMOTE,
    });
    write(path.join(movie, 'media', 'theme.mp3'));
    write(path.join(movie, 'media', 'unused.jpg'));
    // Selected in the web with a random name, stored as the address that served it
    const random = write(path.join(series, 'media', '19001073.jpg'));
    await SeriesModel.save({
      id: 's',
      libraryId: 'lib',
      folder: series,
      coverSrc: `/api/images/local?path=${encodeURIComponent(random)}`,
    } as SeriesModel);
    write(path.join(series, 'media', 's1_background.jpg'));
    await SeasonModel.save({
      id: 'x',
      seriesId: 's',
      seasonNumber: 1,
      backgroundSrc: REMOTE,
    } as SeasonModel);
    return { movie, series };
  };

  it('writes nothing in a dry run', async () => {
    const { movie, series } = await setup();

    const report = await migrateArtwork({ dryRun: true });

    expect(report.copied).toHaveLength(3);
    expect(list(movie)).toEqual(['media']);
    expect(list(path.join(series, 'media'))).toEqual(['19001073.jpg', 's1_background.jpg']);
    expect((await MovieModel.findOne({ where: { id: 'm' } }))!.coverSrc).toContain('media');
  });

  it('moves the images next to the content, leaving other files and remote images alone', async () => {
    const { movie, series } = await setup();

    await migrateArtwork();

    expect(list(movie)).toEqual(['media', 'poster.jpg']);
    expect(list(path.join(movie, 'media'))).toEqual(['theme.mp3', 'unused.jpg']);
    expect(list(series)).toEqual(['media', 'poster.jpg', 'season01-background.jpg']);
    expect(list(path.join(series, 'media'))).toEqual([]);
    const saved = (await MovieModel.findOne({ where: { id: 'm' } }))!;
    expect(saved.coverSrc).toBe(path.join(movie, 'poster.jpg'));
    expect(saved.logoSrc).toBe(REMOTE);
    expect(download).not.toHaveBeenCalled();

    const again = await migrateArtwork();
    expect(again.copied).toEqual([]);
    expect(again.removed).toEqual([]);
  });

  it('never overwrites an image already next to the content', async () => {
    const { movie } = await setup();
    const own = write(path.join(movie, 'poster.png'), PNG);

    await migrateArtwork();

    expect(fs.readFileSync(own)).toEqual(PNG);
    expect(fs.existsSync(path.join(movie, 'media', 'poster.jpg'))).toBe(true);
  });
});

describe('themes, background videos and general season files', () => {
  const addShow = async (seasons: number) => {
    const folder = path.join(root, 'Show');
    fs.mkdirSync(folder, { recursive: true });
    await SeriesModel.save({ id: 's', libraryId: 'lib', folder } as SeriesModel);
    for (let number = 1; number <= seasons; number++) {
      await SeasonModel.save({
        id: `s${number}`,
        seriesId: 's',
        seasonNumber: number,
        order: number,
      } as SeasonModel);
    }
    return folder;
  };
  const season = (number: number) => ({ id: `s${number}`, seriesId: 's', seasonNumber: number });
  const song = (id: string) => write(path.join(appData, 'resources', 'music', id, `${id}.opus`));

  it('uses the general file for the seasons without their own one', async () => {
    const folder = await addShow(2);
    const general = write(path.join(folder, 'theme.mp3'));

    expect(await findThemeMedia('season', season(2), 'theme')).toBe(general);
    const own = write(path.join(folder, 'season02-theme.opus'));
    expect(await findThemeMedia('season', season(2), 'theme')).toBe(own);
    expect(await findThemeMedia('season', season(1), 'theme')).toBe(general);
  });

  it('names the first chosen file simply, and the next ones by season', async () => {
    const folder = await addShow(2);

    expect((await themeMediaSlot('season', season(2), 'video'))!.name).toBe('video');
    write(path.join(folder, 'video.mp4'));
    expect((await themeMediaSlot('season', season(1), 'video'))!.name).toBe('season01-video');
  });

  it('replaces the general file of an only season', async () => {
    const folder = await addShow(1);
    write(path.join(folder, 'theme.mp3'));

    expect((await themeMediaSlot('season', season(1), 'theme'))!.name).toBe('theme');
  });

  it('replaces a previous file only when asked to', async () => {
    const folder = path.join(root, 'Akira');
    const own = write(path.join(folder, 'theme.mp3'));
    const slot = { folder, name: 'theme' };
    const download = () => {
      const stem = temporaryStem(slot);
      write(`${stem}.opus`, PNG);
      return stem;
    };

    expect(commitThemeMedia(slot, 'theme', download(), { overwrite: false })).toBe(own);
    expect(list(folder)).toEqual(['theme.mp3']);
    commitThemeMedia(slot, 'theme', download(), { overwrite: true });
    expect(list(folder)).toEqual(['theme.opus']);
  });

  it('moves the downloaded songs, and never replaces the one of the user', async () => {
    const empty = path.join(root, 'Akira');
    const owned = path.join(root, 'Paprika');
    fs.mkdirSync(empty);
    write(path.join(owned, 'theme.mp3'), PNG);
    const loose = write(path.join(root, 'Loose.mkv'));
    await addMovie('a', empty);
    await addMovie('p', owned);
    await addMovie('l', loose);
    const songs = ['a', 'p', 'l'].map(song);

    await migrateThemeMedia({ dryRun: true });
    expect(songs.every((file) => fs.existsSync(file))).toBe(true);
    expect(list(empty)).toEqual([]);

    const report = await migrateThemeMedia();

    expect(list(empty)).toEqual(['theme.opus']);
    expect(list(owned)).toEqual(['theme.mp3']);
    expect(fs.readFileSync(path.join(owned, 'theme.mp3'))).toEqual(PNG);
    // Moved, removed because the user had one, and kept for the movie without folder
    expect(songs.map((file) => fs.existsSync(file))).toEqual([false, false, true]);
    expect(report).toMatchObject({ failed: 0, unreachable: 0 });
    expect((await migrateThemeMedia()).moved).toEqual([]);
  });

  it('gives the simple name to the background of an only season', async () => {
    const folder = await addShow(1);
    write(path.join(folder, 'season01-background.jpg'));

    await simplifyOnlySeasonBackground('s');

    expect(list(folder)).toEqual(['background.jpg']);
    expect((await SeasonModel.findOne({ where: { id: 's1' } }))!.backgroundSrc).toBe(
      path.join(folder, 'background.jpg'),
    );
  });

  it('does not take the background videos as content', () => {
    expect(['video.mp4', 'season02-video.webm', '.video-a1.tmp.webm'].every(isThemeVideoFile)).toBe(
      true,
    );
    expect(['Video Killer (1999).mkv', 'S01E01.mkv'].some(isThemeVideoFile)).toBe(false);
  });
});

