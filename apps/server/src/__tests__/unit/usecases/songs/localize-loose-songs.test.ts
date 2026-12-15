import type { MusicMetadataPort } from '@/api/v1/albums/application/ports/MusicMetadataPort';
import type { SongsRepositoryPort } from '@/api/v1/songs/application/ports/SongsRepositoryPort';
import { LocalizeLooseSongsUseCase } from '@/api/v1/songs/application/usecases/LocalizeLooseSongsUseCase';

jest.mock('@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo', () => ({
  getAudioInfo: jest
    .fn()
    .mockResolvedValue({ album: 'ブルーバード', artist: 'いきものがかり', date: '2008' }),
}));

const song = {
  id: 'song-1',
  title: 'ブルーバード',
  fileSrc: '/music/blue-bird.flac',
  artists: ['いきものがかり'],
  discNumber: 1,
  trackNumber: 1,
  duration: 220,
};

function setup(found: Awaited<ReturnType<MusicMetadataPort['findInternationalNames']>>) {
  const songs = { findById: jest.fn().mockResolvedValue(song), update: jest.fn() };
  const provider = { findInternationalNames: jest.fn().mockResolvedValue(found) };
  const useCase = new LocalizeLooseSongsUseCase(
    songs as unknown as SongsRepositoryPort,
    provider as unknown as MusicMetadataPort,
  );
  return { useCase, songs, provider };
}

describe('LocalizeLooseSongsUseCase', () => {
  it('gives the songs without an album their international title and artist', async () => {
    const { useCase, songs, provider } = setup({
      albumTitle: 'Blue Bird',
      artist: { localName: 'いきものがかり', name: 'Ikimono-gakari' },
      tracks: [{ id: 'song-1', title: 'Blue Bird' }],
    });

    expect(await useCase.execute(['song-1'])).toBe(true);

    expect(provider.findInternationalNames).toHaveBeenCalledWith(
      expect.objectContaining({ year: '2008', artists: ['いきものがかり'] }),
    );
    expect(songs.update).toHaveBeenCalledWith('song-1', {
      title: 'Blue Bird',
      artists: ['Ikimono-gakari'],
    });
  });

  it('changes nothing when the catalog does not know them', async () => {
    const { useCase, songs } = setup(null);

    expect(await useCase.execute(['song-1'])).toBe(false);
    expect(songs.update).not.toHaveBeenCalled();
  });
});
