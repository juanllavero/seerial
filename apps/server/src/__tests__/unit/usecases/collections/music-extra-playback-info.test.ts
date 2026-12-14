import { GetMusicExtraPlaybackInfoUseCase } from '@/api/v1/collections/application/usecases/GetMusicExtraPlaybackInfoUseCase';

jest.mock('@/api/v1/shared/infrastructure/services/MediaDetailsService', () => ({
  findExtrasOf: jest.fn(async () => [
    { title: 'Vivarium', src: 'vivarium.mkv', type: 'lyrics' },
    { title: 'Show', src: 'show.mkv', type: 'live' },
  ]),
}));
jest.mock('@/api/v1/shared/infrastructure/adapters/ffmpeg/mediaInfo', () => ({
  getMediaInfo: jest.fn(async () => ({ subtitleTracks: [] })),
}));

function buildUseCase(subsMode?: string) {
  const findCollection = { execute: jest.fn(async () => ({ albums: [{ libraryId: 'music' }] })) };
  const getLibrary = { execute: jest.fn(async () => ({ subsMode })) };
  return new GetMusicExtraPlaybackInfoUseCase(
    findCollection as never,
    getLibrary as never,
    { execute: jest.fn() } as never,
    { execute: jest.fn() } as never,
  );
}

describe('GetMusicExtraPlaybackInfoUseCase', () => {
  it.each([
    ['vivarium.mkv', undefined, 'alwaysSubs'],
    ['vivarium.mkv', 'manualSubs', 'manualSubs'],
    ['show.mkv', undefined, 'autoSubs'],
  ])('chooses how %s shows subtitles with a library in %s', async (file, mode, expected) => {
    const info = await buildUseCase(mode).execute({ collectionId: 'collection-1' }, file);

    expect(info.playBackConfig?.subsMode).toBe(expected);
  });

  it('does not read a file that is not an extra of the collection', async () => {
    await expect(buildUseCase().execute({ collectionId: 'collection-1' }, 'secret.mkv')).rejects.toThrow();
  });
});
