/**
 * Rescans of libraries whose files were renamed or replaced, with a real database, real files and
 * the real ffmpeg. Only the lookups on the internet of movies and series are left out.
 */
import 'reflect-metadata';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { EpisodeModel } from '@/api/v1/episodes/infrastructure/persistence/models/EpisodeModel';
import { scanQueue } from '@/api/v1/libraries/application/services/ScanQueue';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { PlayListItemModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListItemModel';
import { PlayListModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListModel';
import { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import {
  fileSystemService,
  useCases,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { UserModel } from '@/api/v1/users/infrastructure/persistence/models/UserModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import { WatchListModel } from '@/api/v1/watch-lists/infrastructure/persistence/models/WatchListModel';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

let root: string;
let clock = Date.now() - 100_000;

/** Each file gets its own time, as files copied at different moments do */
function touch(file: string) {
  clock += 5000;
  fs.utimesSync(file, clock / 1000, clock / 1000);
}

function audio(file: string, tags: Record<string, string>) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const metadata = Object.entries(tags).flatMap(([key, value]) => ['-metadata', `${key}=${value}`]);
  execFileSync(ffmpeg as string, [
    ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=duration=1'],
    ...metadata,
    file,
  ]);
  touch(file);
}

function audioWithPicture(file: string, color: string) {
  execFileSync(ffmpeg as string, [
    ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=duration=1'],
    ...['-f', 'lavfi', '-i', `color=c=${color}:size=64x64:duration=1`],
    ...['-map', '0:a', '-map', '1:v', '-frames:v', '1', '-c:v', 'mjpeg'],
    ...['-disposition:v', 'attached_pic', file],
  ]);
  touch(file);
}

function video(file: string, audioTracks: number) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tracks = Array.from({ length: audioTracks });
  execFileSync(ffmpeg as string, [
    ...['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=size=64x64:duration=1'],
    ...tracks.flatMap(() => ['-f', 'lavfi', '-i', 'sine=duration=1']),
    ...['-map', '0:v', ...tracks.flatMap((_, i) => ['-map', `${i + 1}:a`])],
    ...['-c:v', 'mpeg4', '-c:a', 'aac', file],
  ]);
  touch(file);
}

async function scan(libraryId: string) {
  const library = await LibraryModel.findOneByOrFail({ id: libraryId });
  await useCases.scanLibrary().execute(library as never, false);
  await scanQueue.idle();
}

async function createLibrary(type: LibraryModel['type']) {
  return LibraryModel.create({
    id: 'lib',
    name: type,
    type,
    language: 'en-US',
    folders: [root],
    analyzedFiles: {},
    analyzedFolders: {},
  }).save();
}

beforeAll(async () => {
  DatabaseManager.dataSource = await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

beforeEach(async () => {
  await clearAllTables(await getTestDataSource());
  root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'seerial-rescan-')));
  jest
    .spyOn(fileSystemService, 'getExternalPath')
    .mockImplementation((relative: string) => path.join(root, '.seerial-data', relative));
});

afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(root, { recursive: true, force: true });
});

describe('music', () => {
  it('keeps the songs of a playlist in their order when their files are replaced', async () => {
    const mix = path.join(root, 'Playlists', 'Mix');
    audio(path.join(mix, 'a.mp3'), { title: 'Alpha', artist: 'First' });
    audio(path.join(mix, 'b.mp3'), { title: 'Bravo', artist: 'First' });
    audio(path.join(mix, 'c.mp3'), { title: 'Charlie', artist: 'First' });
    await createLibrary(LibraryTypes.MUSIC);
    await scan('lib');

    const playlist = await PlayListModel.findOneByOrFail({ folder: mix });
    const songs = await SongModel.find();
    expect(songs).toHaveLength(3);
    const idOf = (title: string) => songs.find((song) => song.title === title)?.id as string;
    const order = [idOf('Charlie'), idOf('Alpha'), idOf('Bravo')];
    for (const [position, songId] of order.entries()) {
      await PlayListItemModel.update({ playlistId: playlist.id, songId }, { position });
    }

    // Another format with the same name, another name with the same song, and the same path
    fs.rmSync(path.join(mix, 'a.mp3'));
    audio(path.join(mix, 'a.flac'), { title: 'Alpha (Remaster)', artist: 'Second' });
    fs.rmSync(path.join(mix, 'b.mp3'));
    audio(path.join(mix, 'something else.flac'), { title: 'Bravo', artist: 'Second' });
    audio(path.join(mix, 'c.mp3'), { title: 'Charlie 2', artist: 'Second' });
    await scan('lib');

    const items = await PlayListItemModel.find({ order: { position: 'ASC' } });
    expect(items.map((item) => item.songId)).toEqual(order);
    const after = await SongModel.find();
    expect(after).toHaveLength(3);
    const byId = new Map(after.map((song) => [song.id, song]));
    expect(order.map((id) => byId.get(id)?.title)).toEqual([
      'Charlie 2',
      'Alpha (Remaster)',
      'Bravo',
    ]);
    expect(order.map((id) => byId.get(id)?.artists)).toEqual([['Second'], ['Second'], ['Second']]);
  });

  it('updates an album and its tracks, keeping their ids and what was edited', async () => {
    const folder = path.join(root, 'Record');
    audio(path.join(folder, '01 One.mp3'), { title: 'One', track: '1', album: 'Old Album' });
    audio(path.join(folder, '02 Two.mp3'), { title: 'Two', track: '2', album: 'Old Album' });
    await createLibrary(LibraryTypes.MUSIC);
    await scan('lib');

    const album = await AlbumModel.findOneByOrFail({ folder });
    expect(album.title).toBe('Old Album');
    const before = await SongModel.find({ order: { trackNumber: 'ASC' } });
    await SongModel.update(before[1].id, { title: 'My own title' });

    fs.rmSync(path.join(folder, '01 One.mp3'));
    fs.rmSync(path.join(folder, '02 Two.mp3'));
    audio(path.join(folder, 'First.flac'), { title: 'One v2', track: '1', album: 'New Album' });
    audio(path.join(folder, 'Second.flac'), { title: 'Two v2', track: '2', album: 'New Album' });
    await scan('lib');

    const albums = await AlbumModel.find();
    expect(albums.map(({ id, title }) => ({ id, title }))).toEqual([
      { id: album.id, title: 'New Album' },
    ]);
    const after = await SongModel.find({ order: { trackNumber: 'ASC' } });
    expect(after.map(({ id, title, codec }) => ({ id, title, codec }))).toEqual([
      { id: before[0].id, title: 'One v2', codec: 'flac' },
      { id: before[1].id, title: 'My own title', codec: 'flac' },
    ]);
  });

  it('takes the cover from the songs when the album has none, and follows it', async () => {
    const folder = path.join(root, 'Record');
    const file = path.join(folder, '01 One.mp3');
    audio(file, { title: 'One', track: '1', album: 'Record' });
    await createLibrary(LibraryTypes.MUSIC);
    await scan('lib');
    expect((await AlbumModel.findOneByOrFail({ folder })).coverSrc).toBeFalsy();

    audioWithPicture(file, 'red');
    await scan('lib');
    const cover = path.join(folder, 'cover.jpg');
    expect((await AlbumModel.findOneByOrFail({ folder })).coverSrc).toBe(cover);
    const red = fs.readFileSync(cover);

    audioWithPicture(file, 'blue');
    await scan('lib');
    expect(fs.readFileSync(cover).equals(red)).toBe(false);
    expect(fs.existsSync(path.join(folder, 'cover-previous.jpg'))).toBe(false);
  });

  it('only replaces a cover of the user on request, and keeps a copy of it', async () => {
    const folder = path.join(root, 'Record');
    const file = path.join(folder, '01 One.mp3');
    audio(file, { title: 'One', track: '1', album: 'Record' });
    const cover = path.join(folder, 'cover.jpg');
    const mine = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('my own cover')]);
    fs.writeFileSync(cover, mine);
    await createLibrary(LibraryTypes.MUSIC);
    await scan('lib');

    audioWithPicture(file, 'red');
    await scan('lib');
    expect(fs.readFileSync(cover).equals(mine)).toBe(true);

    const album = await AlbumModel.findOneByOrFail({ folder });
    await useCases.refreshMusicMetadata().album(album.id);
    expect(fs.readFileSync(cover).equals(mine)).toBe(false);
    expect(fs.readFileSync(path.join(folder, 'cover-previous.jpg')).equals(mine)).toBe(true);
  });

  it('reads the tags again on request, for files replaced before they were tracked', async () => {
    const mix = path.join(root, 'Playlists', 'Mix');
    audio(path.join(mix, 'a.mp3'), { title: 'New title', artist: 'New artist' });
    await createLibrary(LibraryTypes.MUSIC);
    await scan('lib');
    // As a previous version left it: the file was replaced, only its time was updated
    const song = (await SongModel.find())[0];
    await SongModel.update(song.id, { title: 'Stale', artists: ['Stale'], fileTags: null });

    await scan('lib');
    expect((await SongModel.findOneByOrFail({ id: song.id })).title).toBe('Stale');

    const playlist = (await PlayListModel.find())[0];
    await useCases.refreshMusicMetadata().playlist(playlist.id);
    expect(await SongModel.findOneByOrFail({ id: song.id })).toMatchObject({
      title: 'New title',
      artists: ['New artist'],
    });
  });
});

describe('videos', () => {
  beforeEach(() => {
    // They look the content up on the internet
    jest.spyOn(useCases, 'scanMovie').mockReturnValue({ execute: jest.fn() } as never);
    jest.spyOn(useCases, 'scanSeries').mockReturnValue({ execute: jest.fn() } as never);
  });

  async function watched(videoId: string) {
    await UserModel.create({ id: 'user', username: 'user', password: 'x' }).save();
    await WatchListModel.create({
      userId: 'user',
      videoId,
      timeWatched: 1234,
      watched: false,
      lastWatched: new Date().toISOString(),
    }).save();
  }

  it('keeps a movie and its progress when its file is replaced, and reads the new tracks', async () => {
    const folder = path.join(root, 'Film (2000)');
    const oldFile = path.join(folder, 'old rip.mp4');
    const newFile = path.join(folder, 'UHD remux.mkv');
    video(oldFile, 1);
    await createLibrary(LibraryTypes.MOVIES);
    const movie = await MovieModel.create({ libraryId: 'lib', folder }).save();
    const stored = await VideoModel.create({ fileSrc: oldFile, movieId: movie.id }).save();
    await LibraryModel.update('lib', {
      analyzedFiles: { [oldFile]: stored.id },
      analyzedFolders: { [folder]: movie.id },
    } as never);
    await scan('lib');
    await watched(stored.id);

    fs.rmSync(oldFile);
    video(newFile, 2);
    await scan('lib');

    expect((await MovieModel.find()).map(({ id }) => id)).toEqual([movie.id]);
    const videos = await VideoModel.find();
    expect(videos.map(({ id, fileSrc }) => ({ id, fileSrc }))).toEqual([
      { id: stored.id, fileSrc: newFile },
    ]);
    expect(videos[0].audioTracks).toHaveLength(2);
    expect((await WatchListModel.findOneByOrFail({ videoId: stored.id })).timeWatched).toBe(1234);
    expect((await LibraryModel.findOneByOrFail({ id: 'lib' })).analyzedFiles).toEqual({
      [newFile]: stored.id,
    });
  });

  it('keeps a movie loose in the root of the library when its file changes format', async () => {
    const oldFile = path.join(root, 'Alien (1979).mp4');
    const newFile = path.join(root, 'Alien (1979).mkv');
    video(oldFile, 1);
    await createLibrary(LibraryTypes.MOVIES);
    const movie = await MovieModel.create({ libraryId: 'lib', folder: oldFile }).save();
    const stored = await VideoModel.create({ fileSrc: oldFile, movieId: movie.id }).save();
    await LibraryModel.update('lib', {
      analyzedFiles: { [oldFile]: stored.id },
      analyzedFolders: { [oldFile]: movie.id },
    } as never);

    fs.rmSync(oldFile);
    video(newFile, 1);
    await scan('lib');

    expect(await MovieModel.find()).toMatchObject([{ id: movie.id, folder: newFile }]);
    expect(await VideoModel.find()).toMatchObject([{ id: stored.id, fileSrc: newFile }]);
  });

  it('keeps an episode and its progress when its file is replaced', async () => {
    const folder = path.join(root, 'Show');
    const oldFile = path.join(folder, 'Show S01E01 720p.mp4');
    const newFile = path.join(folder, 'show.s01e01.2160p.mkv');
    video(oldFile, 1);
    await createLibrary(LibraryTypes.SHOWS);
    const series = await SeriesModel.create({ libraryId: 'lib', folder, name: 'Show' }).save();
    const season = await SeasonModel.create({ seriesId: series.id }).save();
    const episode = await EpisodeModel.create({ seasonId: season.id, episodeNumber: 1 }).save();
    const stored = await VideoModel.create({ fileSrc: oldFile, episodeId: episode.id }).save();
    await LibraryModel.update('lib', {
      analyzedFiles: { [oldFile]: episode.id },
      analyzedFolders: { [folder]: series.id },
    } as never);
    await scan('lib');
    await watched(stored.id);

    fs.rmSync(oldFile);
    video(newFile, 2);
    await scan('lib');

    expect((await EpisodeModel.find()).map(({ id }) => id)).toEqual([episode.id]);
    expect(await VideoModel.find()).toMatchObject([{ id: stored.id, fileSrc: newFile }]);
    expect((await WatchListModel.findOneByOrFail({ videoId: stored.id })).timeWatched).toBe(1234);
  });

  it('reads again a video replaced by another file with the same name', async () => {
    const folder = path.join(root, 'Film (2000)');
    const file = path.join(folder, 'film.mkv');
    video(file, 1);
    await createLibrary(LibraryTypes.MOVIES);
    const movie = await MovieModel.create({ libraryId: 'lib', folder }).save();
    const stored = await VideoModel.create({ fileSrc: file, movieId: movie.id }).save();
    await LibraryModel.update('lib', {
      analyzedFiles: { [file]: stored.id },
      analyzedFolders: { [folder]: movie.id },
    } as never);
    await scan('lib');

    video(file, 3);
    await scan('lib');

    expect((await VideoModel.findOneByOrFail({ id: stored.id })).audioTracks).toHaveLength(3);
  });
});

describe('a database of the previous version', () => {
  it('gets the new columns without rebuilding any table', async () => {
    const dataSource = await getTestDataSource();
    const added = {
      Album: ['file_tags', 'embedded_cover_hash'],
      Song: ['file_size', 'file_tags'],
      Video: ['file_size', 'file_modified_at'],
    };
    for (const [table, columns] of Object.entries(added)) {
      for (const column of columns) {
        await dataSource.query(`ALTER TABLE "${table}" DROP COLUMN "${column}"`);
      }
    }
    const pending = async () =>
      (await dataSource.driver.createSchemaBuilder().log()).upQueries.map(({ query }) => query);
    expect(await pending()).not.toEqual([]);

    await (DatabaseManager as unknown as { addMetadataColumns(): Promise<void> }).addMetadataColumns();

    const rebuilds = (await pending()).filter((query) => /temporary_(Album|Song|Video)/i.test(query));
    expect(rebuilds).toEqual([]);
  });
});
