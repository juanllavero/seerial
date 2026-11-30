import type { Song } from '@seerial/domain';
import type { MobileAudioServicePort } from '@/api/v1/music/application/ports/MobileAudioServicePort';
import { planMobileDelivery } from '@/api/v1/music/application/services/MobileDeliveryPlan';
import { PrepareMobileStreamUseCase } from '@/api/v1/music/application/usecases/PrepareMobileStreamUseCase';

describe('planMobileDelivery (iOS)', () => {
  const plan = (extension: string, codec: string, channels = 2) =>
    planMobileDelivery(extension, { codec, channels }, 'ios');

  it('sends Dolby Atmos E-AC-3 in M4A/MP4 untouched', () => {
    expect(plan('.m4a', 'eac3', 6)).toMatchObject({
      mode: 'passthrough',
      codec: 'eac3',
      container: 'm4a',
      channels: 6,
    });
    expect(plan('.MP4', 'eac3', 8)).toMatchObject({ mode: 'passthrough', container: 'mp4' });
  });

  it('sends the formats iOS decodes untouched', () => {
    expect(plan('.mp3', 'mp3').mode).toBe('passthrough');
    expect(plan('.flac', 'flac').mode).toBe('passthrough');
    expect(plan('.m4a', 'alac').mode).toBe('passthrough');
    expect(plan('.m4a', 'aac').mode).toBe('passthrough');
    expect(plan('.wav', 'pcm_s24le').mode).toBe('passthrough');
  });

  it('only changes the container when the codec is playable', () => {
    expect(plan('.mka', 'eac3', 6)).toMatchObject({
      mode: 'remux',
      container: 'm4a',
      codecArgs: ['-c:a', 'copy'],
    });
    expect(plan('.mkv', 'flac')).toMatchObject({ mode: 'remux', container: 'flac' });
    expect(plan('.ec3', 'eac3', 6)).toMatchObject({ mode: 'remux', container: 'm4a' });
  });

  it('keeps the channels of TrueHD and multichannel lossy audio as AAC', () => {
    expect(plan('.mka', 'truehd', 8)).toMatchObject({
      mode: 'transcode',
      codec: 'aac',
      channels: 8,
    });
    expect(plan('.mkv', 'dts', 6)).toMatchObject({ mode: 'transcode', codec: 'aac', channels: 6 });
  });

  it('converts lossless audio to ALAC and lossy audio to stereo AAC', () => {
    expect(plan('.wv', 'wavpack')).toMatchObject({
      mode: 'transcode',
      codec: 'alac',
      container: 'm4a',
    });
    expect(plan('.opus', 'opus')).toMatchObject({ mode: 'transcode', codec: 'aac', channels: 2 });
    expect(plan('.ogg', 'vorbis')).toMatchObject({ mode: 'transcode', codec: 'aac' });
  });

  it('lets Android play Opus as it is', () => {
    expect(planMobileDelivery('.opus', { codec: 'opus', channels: 2 }, 'android').mode).toBe(
      'passthrough',
    );
  });
});

describe('PrepareMobileStreamUseCase', () => {
  const baseSong: Song = {
    id: 'song-1',
    title: 'Song',
    codec: 'flac',
    hasDolbyAtmos: false,
    trackNumber: 1,
    discNumber: 1,
    artists: [],
    composers: [],
    duration: 200,
    fileSrc: '/music/song.flac',
    atmosFileSrc: null,
  };

  const audio: MobileAudioServicePort = {
    prepare: jest.fn(async (path: string) => ({
      path,
      mode: 'passthrough' as const,
      codec: path.endsWith('.m4a') ? 'eac3' : 'flac',
      container: path.split('.').pop() ?? '',
      channels: path.endsWith('.m4a') ? 6 : 2,
      mimeType: 'audio/mp4',
    })),
  };

  const useCase = (song: Song | null) => new PrepareMobileStreamUseCase(async () => song, audio);

  it('plays the .atmos companion when Atmos is preferred', async () => {
    const song = { ...baseSong, hasDolbyAtmos: true, atmosFileSrc: '/music/song.atmos.m4a' };
    const result = await useCase(song).execute('song-1', { preferAtmos: true });
    expect(result).toMatchObject({
      path: '/music/song.atmos.m4a',
      variant: 'atmos',
      isAtmos: true,
    });
  });

  it('plays the original when Atmos is turned off', async () => {
    const song = { ...baseSong, hasDolbyAtmos: true, atmosFileSrc: '/music/song.atmos.m4a' };
    const result = await useCase(song).execute('song-1', { preferAtmos: false });
    expect(result).toMatchObject({
      path: '/music/song.flac',
      variant: 'original',
      isAtmos: false,
      isLossless: true,
    });
  });

  it('uses the original file when it is Atmos itself', async () => {
    const song = { ...baseSong, hasDolbyAtmos: true, fileSrc: '/music/song.m4a', codec: 'eac3' };
    const result = await useCase(song).execute('song-1', { variant: 'atmos' });
    expect(result).toMatchObject({ path: '/music/song.m4a', variant: 'atmos', isAtmos: true });
  });

  it('answers null for unknown songs', async () => {
    expect(await useCase(null).execute('missing', {})).toBeNull();
  });
});
