import type { AlbumsRepositoryPort } from '@/api/v1/albums/application/ports/AlbumsRepositoryPort';
import type { MusicMetadataPort } from '@/api/v1/albums/application/ports/MusicMetadataPort';
import { LocalizeAlbumNamesUseCase } from '@/api/v1/albums/application/usecases/LocalizeAlbumNamesUseCase';
import type { ArtistsRepositoryPort } from '@/api/v1/artists/application/ports/ArtistsRepositoryPort';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';
import type { SongsRepositoryPort } from '@/api/v1/songs/application/ports/SongsRepositoryPort';

const album = (overrides = {}) => ({
  id: 'album-1',
  title: 'ホログラム',
  year: '2009',
  albumArtists: [{ artist: { id: 'artist-1', name: '宇多田ヒカル' } }],
  songs: [
    {
      id: 'song-1',
      title: 'ホログラム',
      artists: ['宇多田ヒカル', 'Someone'],
      discNumber: 1,
      trackNumber: 1,
      duration: 249,
    },
  ],
  ...overrides,
});

function setup(
  found: Awaited<ReturnType<MusicMetadataPort['findInternationalNames']>>,
  data = album(),
) {
  const albums = {
    findById: jest.fn().mockResolvedValue(data),
    update: jest.fn(),
    addArtistToAlbum: jest.fn(),
    removeArtistFromAlbum: jest.fn(),
    findIdsByArtist: jest.fn().mockResolvedValue([]),
  };
  const songs = { update: jest.fn() };
  const artists = {
    getByName: jest.fn().mockResolvedValue(null),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const provider = { findInternationalNames: jest.fn().mockResolvedValue(found) };
  const notifications = { mutateAlbum: jest.fn() };
  const useCase = new LocalizeAlbumNamesUseCase(
    albums as unknown as AlbumsRepositoryPort,
    songs as unknown as SongsRepositoryPort,
    artists as unknown as ArtistsRepositoryPort,
    provider as unknown as MusicMetadataPort,
    notifications as unknown as NotificationServicePort,
  );
  return { useCase, albums, songs, artists, provider };
}

const names = {
  albumTitle: 'Hologram',
  artist: { localName: '宇多田ヒカル', name: 'Hikaru Utada' },
  tracks: [{ id: 'song-1', title: 'Hologram' }],
};

describe('LocalizeAlbumNamesUseCase', () => {
  it('gives the album, its songs and its artist their international names', async () => {
    const { useCase, albums, songs, artists } = setup(names);

    expect(await useCase.execute('album-1')).toBe(true);

    expect(albums.update).toHaveBeenCalledWith(
      'album-1',
      expect.objectContaining({ title: 'Hologram', internationalNamesAt: expect.any(String) }),
    );
    expect(songs.update).toHaveBeenCalledWith('song-1', {
      title: 'Hologram',
      originalTitle: 'ホログラム',
    });
    expect(artists.update).toHaveBeenCalledWith('artist-1', { name: 'Hikaru Utada' });
    expect(songs.update).toHaveBeenCalledWith('song-1', { artists: ['Hikaru Utada', 'Someone'] });
  });

  it('joins the album to the artist that already has the name', async () => {
    const { useCase, albums, artists } = setup(names);
    artists.getByName.mockResolvedValue({ id: 'artist-2', name: 'Hikaru Utada' });

    await useCase.execute('album-1');

    expect(albums.addArtistToAlbum).toHaveBeenCalledWith('artist-2', 'album-1');
    expect(albums.removeArtistFromAlbum).toHaveBeenCalledWith('artist-1', 'album-1');
    expect(artists.delete).toHaveBeenCalledWith('artist-1');
    expect(artists.update).not.toHaveBeenCalled();
  });

  it('keeps a name when the catalog one is in an Asian script too', async () => {
    const { useCase, songs } = setup({
      ...names,
      tracks: [{ id: 'song-1', title: 'ホログラム (Remix)' }],
    });

    await useCase.execute('album-1');

    expect(songs.update).not.toHaveBeenCalledWith('song-1', { title: expect.anything() });
  });

  it('does not ask for albums that are already in latin letters', async () => {
    const latin = album({
      title: 'Hologram',
      albumArtists: [{ artist: { id: 'artist-1', name: 'Hikaru Utada' } }],
      songs: [
        {
          id: 'song-1',
          title: 'Hologram',
          artists: ['Hikaru Utada'],
          discNumber: 1,
          trackNumber: 1,
          duration: 249,
        },
      ],
    });
    const { useCase, provider } = setup(names, latin);

    expect(await useCase.execute('album-1')).toBe(false);
    expect(provider.findInternationalNames).not.toHaveBeenCalled();
  });

  it('leaves an album that the catalog does not know to be looked up in the next scan', async () => {
    const { useCase, albums } = setup(null);

    expect(await useCase.execute('album-1')).toBe(false);
    expect(albums.update).not.toHaveBeenCalled();
  });

  it('does nothing with an album already looked up', async () => {
    const { useCase, provider } = setup(names, album({ internationalNamesAt: '2:2026-01-01' }));

    expect(await useCase.execute('album-1')).toBe(false);
    expect(provider.findInternationalNames).not.toHaveBeenCalled();
  });
});
