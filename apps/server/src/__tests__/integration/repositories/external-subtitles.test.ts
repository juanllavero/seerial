/** biome-ignore-all lint/style/noNonNullAssertion: <Test file> */

import 'reflect-metadata';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AudioTrack, SubtitleTrack } from '@seerial/domain';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';
import { ExternalSubtitlesService } from '@/api/v1/shared/infrastructure/services/ExternalSubtitlesService';
import { TrackSelectionService } from '@/api/v1/shared/infrastructure/services/TrackSelectionService';
import { UserModel } from '@/api/v1/users/infrastructure/persistence/models/UserModel';
import { UserVideoPreferenceModel } from '@/api/v1/users/infrastructure/persistence/models/UserVideoPreferenceModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

const audio = (languageTag: string): AudioTrack =>
  ({
    id: 1,
    languageTag,
    language: '',
    codec: 'AC3',
    displayTitle: '',
    selected: false,
  }) as AudioTrack;

const pgs = (id: number, languageTag: string, extra: Partial<SubtitleTrack> = {}): SubtitleTrack =>
  ({
    id,
    languageTag,
    language: '',
    codec: 'HDMV_PGS_SUBTITLE',
    displayTitle: '(PGS)',
    title: '',
    selected: false,
    forced: false,
    ...extra,
  }) as SubtitleTrack;

let folder: string;
let videoPath: string;

beforeAll(async () => {
  DatabaseManager.dataSource = await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

beforeEach(async () => {
  await clearAllTables(await getTestDataSource());
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'seerial-external-subs-'));
  videoPath = path.join(folder, 'Movie (2001).mkv');
  fs.writeFileSync(videoPath, '');

  await LibraryModel.save({
    id: 'movies',
    name: 'Movies',
    type: LibraryTypes.MOVIES,
    language: 'es',
    folders: [],
    order: 0,
    hidden: false,
    preferAudioLan: 'es',
    preferSubLan: 'es',
    subsMode: 'autoSubs',
  });
  await UserModel.create({ id: 'user', username: 'user', type: 'admin' }).save();
  await MovieModel.save({ id: 'movie', libraryId: 'movies', name: 'M' });
  await VideoModel.save({
    id: 'video',
    movieId: 'movie',
    fileSrc: videoPath,
    audioTracks: [audio('spa')],
    subtitleTracks: [
      pgs(5, 'eng'),
      pgs(6, 'spa'),
      pgs(7, 'spa', { title: 'Forzados', forced: true }),
    ],
  } as never);
  await TrackSelectionService.applyToLibrary('movies');
});

afterEach(() => fs.rmSync(folder, { recursive: true, force: true }));

const storedVideo = async () => (await VideoModel.findOne({ where: { id: 'video' } }))!;

describe('ExternalSubtitlesService', () => {
  it('starts with the forced track of the file (Spanish audio)', async () => {
    expect((await storedVideo()).selectedSubtitleTrack).toBe(2);
  });

  it('adds a new subtitle file, selects it by default and forgets the picks made before', async () => {
    await UserVideoPreferenceModel.save({
      userId: 'user',
      videoId: 'video',
      selectedAudioTrack: 0,
      selectedSubtitleTrack: 1,
    });
    fs.writeFileSync(path.join(folder, 'Movie (2001).es.srt'), '');

    const payload = { videos: [await storedVideo()] };
    await ExternalSubtitlesService.refresh(payload);

    const video = await storedVideo();
    expect(video.subtitleTracks?.map((track) => track.externalFile ?? track.id)).toEqual([
      5,
      6,
      7,
      'Movie (2001).es.srt',
    ]);
    expect(video.selectedSubtitleTrack).toBe(3);
    // The response carries the new tracks too
    expect(payload.videos[0].selectedSubtitleTrack).toBe(3);
    expect(payload.videos[0].subtitleTracks).toHaveLength(4);

    const preference = await UserVideoPreferenceModel.findOne({
      where: { userId: 'user', videoId: 'video' },
    });
    expect(preference?.selectedSubtitleTrack).toBeNull();
    expect(preference?.selectedAudioTrack).toBe(0);
  });

  it('keeps the picks while the files stay the same', async () => {
    fs.writeFileSync(path.join(folder, 'Movie (2001).es.srt'), '');
    await ExternalSubtitlesService.sync(await storedVideo());
    await UserVideoPreferenceModel.save({
      userId: 'user',
      videoId: 'video',
      selectedAudioTrack: null,
      selectedSubtitleTrack: 0,
    });

    expect(await ExternalSubtitlesService.sync(await storedVideo())).toBeNull();
    const preference = await UserVideoPreferenceModel.findOne({
      where: { userId: 'user', videoId: 'video' },
    });
    expect(preference?.selectedSubtitleTrack).toBe(0);
  });

  it('removes a file that is gone and chooses the default again', async () => {
    const file = path.join(folder, 'Movie (2001).es.srt');
    fs.writeFileSync(file, '');
    await ExternalSubtitlesService.sync(await storedVideo());
    fs.rmSync(file);

    await ExternalSubtitlesService.sync(await storedVideo());

    const video = await storedVideo();
    expect(video.subtitleTracks).toHaveLength(3);
    expect(video.selectedSubtitleTrack).toBe(2);
  });

  it('fixes on startup a video whose default was chosen before its file was known', async () => {
    const video = await storedVideo();
    await VideoModel.update('video', {
      subtitleTracks: [
        ...video.subtitleTracks!,
        { ...pgs(10000, 'spa'), codec: 'SUBRIP', externalFile: 'Movie (2001).es.srt' },
      ],
    });
    expect((await storedVideo()).selectedSubtitleTrack).toBe(2);

    // What runs on startup and after each scan: only videos without a selection, or with files
    await TrackSelectionService.applyToLibrary('movies');

    expect((await storedVideo()).selectedSubtitleTrack).toBe(3);
  });

  it('keeps what is stored when the folder cannot be read', async () => {
    fs.writeFileSync(path.join(folder, 'Movie (2001).es.srt'), '');
    await ExternalSubtitlesService.sync(await storedVideo());
    const video = await storedVideo();

    expect(
      await ExternalSubtitlesService.sync({
        ...video,
        fileSrc: path.join(folder, 'missing', 'Movie (2001).mkv'),
      }),
    ).toBeNull();
    expect((await storedVideo()).subtitleTracks).toHaveLength(4);
  });
});
