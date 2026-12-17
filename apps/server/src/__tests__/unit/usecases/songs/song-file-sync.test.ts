import path from 'node:path';
import type { AudioInfo } from '@seerial/domain';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import type { SongsRepositoryPort } from '@/api/v1/songs/application/ports/SongsRepositoryPort';
import { SongFileSyncService } from '@/api/v1/songs/application/services/SongFileSyncService';
import type { Song } from '@/api/v1/songs/domain/Song';
import { getSongVariant } from '@/utils/songVariants';

jest.mock('@/api/v1/servers/infrastructure/services/ServerSettings', () => ({
  loadServerConfig: jest.fn(() => ({ file: '', config: {} })),
}));

jest.mock('@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo', () => ({
  getAudioInfo: jest.fn(),
}));

const folder = path.join('music', 'album');
const original = path.join(folder, 'song.flac');
const atmos = path.join(folder, 'song.atmos.m4a');

function file(name: string) {
  return { name, isFile: () => true, isDirectory: () => false };
}

function audio(overrides: Partial<AudioInfo> = {}): AudioInfo {
  return {
    title: 'Song',
    codec: 'flac',
    duration: 2,
    hasDolbyAtmos: false,
    audioQuality: 'lossless',
    date: '1999-05-01',
    ...overrides,
  } as AudioInfo;
}

function storedSong(overrides: Partial<Song> = {}): Song {
  return {
    id: 'song-1',
    fileSrc: original,
    codec: 'flac',
    audioQuality: 'lossless',
    duration: 120,
    hasDolbyAtmos: false,
    atmosFileSrc: null,
    fileModifiedAt: 1000,
    year: '1999',
    fileTags: { title: 'Song', artists: [], composers: [], trackNumber: 0, discNumber: 1 },
    ...overrides,
  } as Song;
}

function build(
  probe: Record<string, AudioInfo | undefined>,
  modifiedAt = 1000,
  loudness: Record<string, number> = {},
  normalization = { enabled: false, targetLufs: -24 },
) {
  const fileSystem = {
    getFilesInFolder: jest.fn(),
    getFileStats: jest.fn().mockResolvedValue({ mtimeMs: modifiedAt }),
    isAudioFile: jest.fn().mockReturnValue(true),
  };
  const songsRepo = {
    findByPath: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockImplementation(async (song: Partial<Song>) => ({ ...song, id: 'new' })),
    update: jest.fn().mockImplementation(async (_id: string, patch: Partial<Song>) => patch),
  };
  const readAudioInfo = jest.fn(async (filePath: string) => probe[filePath]);
  const measureLoudness = jest.fn(async (filePath: string) => loudness[filePath] ?? null);

  const service = new SongFileSyncService(
    fileSystem as unknown as FileSystemServicePort,
    songsRepo as unknown as SongsRepositoryPort,
    readAudioInfo,
    measureLoudness,
    async () => normalization,
  );

  return { fileSystem, songsRepo, readAudioInfo, measureLoudness, service };
}

const buildNew = () => ({ title: 'Song' });

describe('tags of a song', () => {
  const tags = { title: 'Song', artists: ['Old'], composers: [], trackNumber: 3, discNumber: 1 };
  const remastered = audio({ title: 'Song (Remaster)', artists: ['New'], trackNumber: 3 });

  async function sync(song: Partial<Song>, modifiedAt = 2000, info = remastered, force = false) {
    const { service, songsRepo } = build({ [original]: info }, modifiedAt);
    songsRepo.findByPath.mockResolvedValue(storedSong({ ...tags, fileTags: tags, ...song }));
    await service.sync(original, undefined, buildNew, { force });
    return songsRepo.update.mock.calls[0]?.[1] as Partial<Song> | undefined;
  }

  it('follow the file when it is replaced', async () => {
    await expect(sync({})).resolves.toMatchObject({
      title: 'Song (Remaster)',
      artists: ['New'],
      fileModifiedAt: 2000,
    });
  });

  it('keep a title edited by the user', async () => {
    const patch = await sync({ title: 'My title' });
    expect(patch).toMatchObject({ artists: ['New'] });
    expect(patch).not.toHaveProperty('title');
  });

  it('keep an international title while the file has the same original one', async () => {
    const patch = await sync(
      { title: 'Romanized', originalTitle: 'Song' },
      2000,
      audio({ title: 'Song', artists: ['New'], trackNumber: 3 }),
    );
    expect(patch).not.toHaveProperty('title');
    expect(patch).not.toHaveProperty('originalTitle');
  });

  it('drop an international title when the file has another one', async () => {
    await expect(sync({ title: 'Romanized', originalTitle: 'Song' })).resolves.toMatchObject({
      title: 'Song (Remaster)',
      originalTitle: null,
    });
  });

  it('are read again on request, when the file was replaced before they were remembered', async () => {
    const fileTags = {
      title: 'Song (Remaster)',
      artists: ['New'],
      composers: [],
      trackNumber: 3,
      discNumber: 1,
      baseline: true,
    };
    await expect(sync({ fileTags }, 1000, remastered, true)).resolves.toMatchObject({
      title: 'Song (Remaster)',
      artists: ['New'],
    });
  });

  it('are left for the next scan when the file cannot be read yet', async () => {
    const { service, songsRepo } = build({}, 2000);
    songsRepo.findByPath.mockResolvedValue(storedSong());

    await service.sync(original, undefined, buildNew);

    for (const [, patch] of songsRepo.update.mock.calls) {
      expect(patch).not.toHaveProperty('fileModifiedAt');
    }
  });
});

describe('getSongVariant', () => {
  it('detects vocals, inst and atmos files with any extension, case-insensitively', () => {
    expect(getSongVariant('/m/a.vocals.flac')).toEqual({ kind: 'vocals', baseName: 'a' });
    expect(getSongVariant('/m/A.INST.mp3')).toEqual({ kind: 'inst', baseName: 'A' });
    expect(getSongVariant('/m/a.b.atmos.m4a')).toEqual({ kind: 'atmos', baseName: 'a.b' });
  });

  it('ignores regular songs and names without a base name', () => {
    expect(getSongVariant('/m/song.flac')).toBeNull();
    expect(getSongVariant('/m/inst.flac')).toBeNull();
    expect(getSongVariant('/m/atmosphere.flac')).toBeNull();
  });
});

describe('SongFileSyncService', () => {
  describe('findCompanions', () => {
    it('matches companions to their song by name inside the same folder', async () => {
      const { service, fileSystem } = build({});
      fileSystem.getFilesInFolder.mockResolvedValue([
        file('Song.flac'),
        file('song.VOCALS.flac'),
        file('song.inst.flac'),
        file('song.atmos.m4a'),
        file('other.atmos.m4a'),
        file('cover.jpg'),
      ]);
      fileSystem.isAudioFile.mockImplementation((p: string) => !p.endsWith('.jpg'));

      const result = await service.findCompanions([path.join(folder, 'Song.flac')]);

      expect(result.get(path.join(folder, 'Song.flac'))).toEqual({
        atmos: [path.join(folder, 'song.atmos.m4a')],
      });
    });
  });

  describe('new songs', () => {
    it('marks an Atmos original as Atmos and ignores its .atmos file', async () => {
      const { service, songsRepo, readAudioInfo } = build({
        [original]: audio({ hasDolbyAtmos: true }),
      });

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ hasDolbyAtmos: true, atmosFileSrc: null, fileModifiedAt: 1000 }),
      );
      expect(readAudioInfo).not.toHaveBeenCalledWith(atmos);
    });

    it('marks a non-Atmos song as Atmos when a valid .atmos file exists', async () => {
      const { service, songsRepo } = build({
        [original]: audio(),
        [atmos]: audio({ hasDolbyAtmos: true }),
      });

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ hasDolbyAtmos: true, atmosFileSrc: atmos }),
      );
    });

    it('keeps the song non-Atmos when the .atmos file is not really Atmos', async () => {
      const { service, songsRepo } = build({ [original]: audio(), [atmos]: audio() });

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ hasDolbyAtmos: false, atmosFileSrc: null }),
      );
    });

    it('stores the year of the file date tag', async () => {
      const { service, songsRepo } = build({ [original]: audio({ date: '1948-01-01' }) });

      await service.sync(original, undefined, buildNew);

      expect(songsRepo.create).toHaveBeenCalledWith(expect.objectContaining({ year: '1948' }));
    });

    it('does not create a song when the file cannot be read', async () => {
      const { service, songsRepo } = build({});

      await expect(service.sync(original, undefined, buildNew)).resolves.toBeNull();
      expect(songsRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('existing songs', () => {
    it('does nothing when nothing changed and does not re-probe files', async () => {
      const { service, songsRepo, readAudioInfo } = build({});
      songsRepo.findByPath.mockResolvedValue(storedSong());

      await service.sync(original, undefined, buildNew);

      expect(songsRepo.update).not.toHaveBeenCalled();
      expect(readAudioInfo).not.toHaveBeenCalled();
    });

    it('registers an .atmos file added after the first scan', async () => {
      const { service, songsRepo } = build({ [atmos]: audio({ hasDolbyAtmos: true }) });
      songsRepo.findByPath.mockResolvedValue(storedSong());

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.update).toHaveBeenCalledWith('song-1', {
        hasDolbyAtmos: true,
        atmosFileSrc: atmos,
      });
    });

    it('stores the gain that brings the original down to the Atmos loudness', async () => {
      const { service, songsRepo } = build({ [atmos]: audio({ hasDolbyAtmos: true }) }, 1000, {
        [original]: -9.04,
        [atmos]: -14.0,
      });
      songsRepo.findByPath.mockResolvedValue(storedSong());

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.update).toHaveBeenCalledWith('song-1', {
        hasDolbyAtmos: true,
        atmosFileSrc: atmos,
        atmosMatchGainDb: -5,
      });
    });

    it('never boosts the original when the Atmos version is louder', async () => {
      const { service, songsRepo } = build({ [atmos]: audio({ hasDolbyAtmos: true }) }, 1000, {
        [original]: -16,
        [atmos]: -12,
      });
      songsRepo.findByPath.mockResolvedValue(storedSong());

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.update).toHaveBeenCalledWith(
        'song-1',
        expect.objectContaining({ atmosMatchGainDb: 0 }),
      );
    });

    it('does not measure again a song whose gain is already stored', async () => {
      const { service, songsRepo, measureLoudness } = build({});
      songsRepo.findByPath.mockResolvedValue(
        storedSong({ hasDolbyAtmos: true, atmosFileSrc: atmos, atmosMatchGainDb: -4 }),
      );

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(measureLoudness).not.toHaveBeenCalled();
      expect(songsRepo.update).not.toHaveBeenCalled();
    });

    describe('volume normalization', () => {
      const on = { enabled: true, targetLufs: -24 };

      it('measures a new plain song and stores the gain to the target', async () => {
        const { service, songsRepo, measureLoudness } = build(
          { [original]: audio() },
          1000,
          { [original]: -9.04 },
          on,
        );

        await service.sync(original, undefined, buildNew);

        expect(measureLoudness).toHaveBeenCalledTimes(1);
        expect(songsRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({ loudnessLufs: -9.04, volumeGainDb: -15 }),
        );
      });

      it('never boosts a song that is quieter than the target', async () => {
        const { service, songsRepo } = build({ [original]: audio() }, 1000, { [original]: -30 }, on);

        await service.sync(original, undefined, buildNew);

        expect(songsRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({ loudnessLufs: -30, volumeGainDb: 0 }),
        );
      });

      it('stores nothing while it is off', async () => {
        const { service, songsRepo, measureLoudness } = build({ [original]: audio() });

        await service.sync(original, undefined, buildNew);

        expect(measureLoudness).not.toHaveBeenCalled();
        expect(songsRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({ loudnessLufs: null, volumeGainDb: null }),
        );
      });

      it('does not touch Atmos songs nor songs with an Atmos version', async () => {
        const first = build({ [original]: audio({ hasDolbyAtmos: true }) }, 1000, {}, on);
        await first.service.sync(original, undefined, buildNew);
        expect(first.measureLoudness).not.toHaveBeenCalled();
        expect(first.songsRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({ loudnessLufs: null, volumeGainDb: null }),
        );

        const paired = build(
          { [original]: audio(), [atmos]: audio({ hasDolbyAtmos: true }) },
          1000,
          { [original]: -9, [atmos]: -14 },
          on,
        );
        await paired.service.sync(original, { atmos: [atmos] }, buildNew);
        expect(paired.songsRepo.create).toHaveBeenCalledWith(
          expect.objectContaining({ loudnessLufs: null, volumeGainDb: null, atmosMatchGainDb: -5 }),
        );
      });

      it('measures an already scanned song once when it is turned on', async () => {
        const { service, songsRepo, measureLoudness } = build({}, 1000, { [original]: -12 }, on);
        songsRepo.findByPath.mockResolvedValue(storedSong());

        await service.sync(original, undefined, buildNew);

        expect(measureLoudness).toHaveBeenCalledTimes(1);
        expect(songsRepo.update).toHaveBeenCalledWith('song-1', {
          loudnessLufs: -12,
          volumeGainDb: -12,
        });
      });

      it('only recomputes the gain, without measuring, when the target changes', async () => {
        const { service, songsRepo, measureLoudness } = build(
          {},
          1000,
          {},
          { enabled: true, targetLufs: -20 },
        );
        songsRepo.findByPath.mockResolvedValue(storedSong({ loudnessLufs: -12, volumeGainDb: -12 }));

        await service.sync(original, undefined, buildNew);

        expect(measureLoudness).not.toHaveBeenCalled();
        expect(songsRepo.update).toHaveBeenCalledWith('song-1', { volumeGainDb: -8 });
      });

      it('measures again a song whose file changed', async () => {
        const { service, songsRepo, measureLoudness } = build(
          { [original]: audio() },
          2000,
          { [original]: -10 },
          on,
        );
        songsRepo.findByPath.mockResolvedValue(storedSong({ loudnessLufs: -12, volumeGainDb: -12 }));

        await service.sync(original, undefined, buildNew);

        expect(measureLoudness).toHaveBeenCalledTimes(1);
        expect(songsRepo.update).toHaveBeenCalledWith(
          'song-1',
          expect.objectContaining({ loudnessLufs: -10, volumeGainDb: -14 }),
        );
      });
    });

    it('trusts a registered .atmos file instead of probing it again', async () => {
      const { service, songsRepo, readAudioInfo } = build({});
      songsRepo.findByPath.mockResolvedValue(
        storedSong({ hasDolbyAtmos: true, atmosFileSrc: atmos }),
      );

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.update).not.toHaveBeenCalled();
      expect(readAudioInfo).not.toHaveBeenCalled();
    });

    it('clears the Atmos data when the .atmos file is removed', async () => {
      const { service, songsRepo } = build({});
      songsRepo.findByPath.mockResolvedValue(
        storedSong({ hasDolbyAtmos: true, atmosFileSrc: atmos }),
      );

      await service.sync(original, undefined, buildNew);

      expect(songsRepo.update).toHaveBeenCalledWith('song-1', {
        hasDolbyAtmos: false,
        atmosFileSrc: null,
      });
    });

    it('detects when the original file becomes Atmos and drops the .atmos file', async () => {
      const { service, songsRepo } = build({ [original]: audio({ hasDolbyAtmos: true }) }, 2000);
      songsRepo.findByPath.mockResolvedValue(
        storedSong({ hasDolbyAtmos: true, atmosFileSrc: atmos }),
      );

      await service.sync(original, { atmos: [atmos] }, buildNew);

      expect(songsRepo.update).toHaveBeenCalledWith('song-1', {
        fileModifiedAt: 2000,
        atmosFileSrc: null,
      });
    });

    it('detects when an Atmos original is replaced by a non-Atmos one', async () => {
      const { service, songsRepo } = build({ [original]: audio() }, 2000);
      songsRepo.findByPath.mockResolvedValue(storedSong({ hasDolbyAtmos: true }));

      await service.sync(original, undefined, buildNew);

      expect(songsRepo.update).toHaveBeenCalledWith('song-1', {
        fileModifiedAt: 2000,
        hasDolbyAtmos: false,
      });
    });

    it('re-analyzes songs scanned before the file time was tracked', async () => {
      const { service, songsRepo, readAudioInfo } = build({
        [original]: audio({ hasDolbyAtmos: true }),
      });
      songsRepo.findByPath.mockResolvedValue(
        storedSong({ fileModifiedAt: null, hasDolbyAtmos: undefined }),
      );

      await service.sync(original, undefined, buildNew);

      expect(readAudioInfo).toHaveBeenCalledWith(original);
      expect(songsRepo.update).toHaveBeenCalledWith('song-1', {
        fileModifiedAt: 1000,
        hasDolbyAtmos: true,
      });
    });

    it('reads once the year of songs without album scanned before it was stored', async () => {
      const { service, songsRepo, readAudioInfo } = build({
        [original]: audio({ date: '1948-01-01' }),
      });
      songsRepo.findByPath.mockResolvedValue(storedSong({ year: null }));

      await service.sync(original, undefined, buildNew);

      expect(readAudioInfo).toHaveBeenCalledWith(original);
      expect(songsRepo.update).toHaveBeenCalledWith('song-1', { year: '1948' });
    });

    it.each(['webm', 'mka'])('reads the missing year of %s songs of an album', async (ext) => {
      const file = path.join(folder, `song.${ext}`);
      const { service, songsRepo } = build({ [file]: audio({ date: '2026' }) });
      songsRepo.findByPath.mockResolvedValue(
        storedSong({ fileSrc: file, year: '', albumId: 'album-1' }),
      );

      await service.sync(file, undefined, buildNew);

      expect(songsRepo.update).toHaveBeenCalledWith('song-1', { year: '2026' });
    });

    it('does not read again a webm song that already has a year', async () => {
      const file = path.join(folder, 'song.webm');
      const { service, songsRepo, readAudioInfo } = build({});
      songsRepo.findByPath.mockResolvedValue(storedSong({ fileSrc: file, year: '2020' }));

      await service.sync(file, undefined, buildNew);

      expect(readAudioInfo).not.toHaveBeenCalled();
      expect(songsRepo.update).not.toHaveBeenCalled();
    });

    it('does not read the files of album songs only for their year', async () => {
      const { service, songsRepo, readAudioInfo } = build({});
      songsRepo.findByPath.mockResolvedValue(storedSong({ year: null, albumId: 'album-1' }));

      await service.sync(original, undefined, buildNew);

      expect(readAudioInfo).not.toHaveBeenCalled();
      expect(songsRepo.update).not.toHaveBeenCalled();
    });
  });
});
