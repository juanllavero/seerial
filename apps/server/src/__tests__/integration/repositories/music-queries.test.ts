import 'reflect-metadata';
import { AlbumArtistModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumArtistModel';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { ArtistModel } from '@/api/v1/artists/infrastructure/persistence/models/ArtistModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MusicQueriesRepositoryImpl } from '@/api/v1/music/infrastructure/persistence/repositories/MusicQueriesRepositoryImpl';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

const queries = new MusicQueriesRepositoryImpl();

beforeAll(async () => {
  DatabaseManager.dataSource = await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

async function seed() {
  const base = { language: 'en', folders: [], order: 0, hidden: false };
  await LibraryModel.save({ ...base, id: 'music-a', name: 'Music A', type: LibraryTypes.MUSIC });
  await LibraryModel.save({ ...base, id: 'music-b', name: 'Music B', type: LibraryTypes.MUSIC });
  await LibraryModel.save({ ...base, id: 'movies', name: 'Movies', type: LibraryTypes.MOVIES });

  await ArtistModel.save({ id: 'artist-1', name: 'Rosalía' });
  await ArtistModel.save({ id: 'artist-2', name: 'Bad Bunny' });

  await AlbumModel.save({
    id: 'album-1',
    libraryId: 'music-a',
    title: 'Motomami',
    year: '2022',
    coverSrc: '/covers/motomami.jpg',
    folder: '/a',
  });
  await AlbumModel.save({
    id: 'album-2',
    libraryId: 'music-a',
    title: 'El Mal Querer',
    year: '2018',
    coverSrc: '/covers/emq.jpg',
    folder: '/b',
  });
  await AlbumModel.save({
    id: 'album-3',
    libraryId: 'music-b',
    title: 'Un Verano Sin Ti',
    year: '2022',
    coverSrc: '',
    folder: '/c',
  });

  await AlbumArtistModel.save({ id: 'aa-1', albumId: 'album-1', artistId: 'artist-1' });
  await AlbumArtistModel.save({ id: 'aa-2', albumId: 'album-2', artistId: 'artist-1' });
  await AlbumArtistModel.save({ id: 'aa-3', albumId: 'album-3', artistId: 'artist-2' });

  const song = (id: string, albumId: string, title: string, trackNumber: number, extra = {}) =>
    SongModel.save({
      id,
      albumId,
      title,
      trackNumber,
      discNumber: 1,
      duration: 180,
      fileSrc: `/m/${id}.flac`,
      codec: 'flac',
      artists: [],
      ...extra,
    });

  await song('s1', 'album-1', 'Saoko', 1, { hasDolbyAtmos: true, codec: 'eac3' });
  await song('s2', 'album-1', 'Candy', 2);
  await song('s3', 'album-2', 'Malamente', 1, { artists: ['Rosalía'] });
  await song('s4', 'album-3', 'Moscow Mule', 1, { artists: ['Bad Bunny'] });
}

describe('MusicQueriesRepositoryImpl', () => {
  beforeEach(async () => {
    await clearAllTables(await getTestDataSource());
    await seed();
  });

  it('lists the albums of every music library with artists, song count and Atmos', async () => {
    const albums = await queries.getAlbums(null);

    expect(albums.map((album) => album.title)).toEqual([
      'El Mal Querer',
      'Motomami',
      'Un Verano Sin Ti',
    ]);
    const motomami = albums.find((album) => album.id === 'album-1');
    expect(motomami).toMatchObject({
      songCount: 2,
      hasDolbyAtmos: true,
      coverSrc: '/covers/motomami.jpg',
      artists: [{ id: 'artist-1', name: 'Rosalía' }],
    });
    expect(albums.find((album) => album.id === 'album-3')).toMatchObject({
      coverSrc: null,
      hasDolbyAtmos: false,
    });
  });

  it('only lists the libraries the user can read', async () => {
    const albums = await queries.getAlbums(['music-b']);
    expect(albums.map((album) => album.id)).toEqual(['album-3']);
    expect(await queries.getAlbums([])).toEqual([]);
  });

  it('returns an album with its tracks in order and its lossless flag', async () => {
    const album = await queries.getAlbum('album-1');
    expect(album?.tracks.map((track) => track.title)).toEqual(['Saoko', 'Candy']);
    expect(album?.tracks[0]).toMatchObject({
      albumTitle: 'Motomami',
      coverSrc: '/covers/motomami.jpg',
      hasDolbyAtmos: true,
    });
    expect(album).toMatchObject({ totalDuration: 360, isLossless: false });
  });

  it('builds the artist list from the album artists', async () => {
    const artists = await queries.getArtists(null);
    expect(artists).toEqual([
      { id: 'artist-2', name: 'Bad Bunny', albumCount: 1, imageSrc: null },
      { id: 'artist-1', name: 'Rosalía', albumCount: 2, imageSrc: '/covers/emq.jpg' },
    ]);
  });

  it('returns an artist with its albums (newest first) and tracks', async () => {
    const artist = await queries.getArtist('artist-1', null);
    expect(artist?.albums.map((album) => album.title)).toEqual(['Motomami', 'El Mal Querer']);
    expect(artist?.tracks.map((track) => track.title)).toEqual(['Saoko', 'Candy', 'Malamente']);
    expect(await queries.getArtist('artist-1', ['music-b'])).toMatchObject({
      albums: [],
      tracks: [],
    });
  });

  it('pages songs by title and filters them by title or artist', async () => {
    const firstPage = await queries.getSongs(null, { offset: 0, limit: 2 });
    expect(firstPage.total).toBe(4);
    expect(firstPage.items.map((track) => track.title)).toEqual(['Candy', 'Malamente']);

    const secondPage = await queries.getSongs(null, { offset: 2, limit: 2 });
    expect(secondPage.items.map((track) => track.title)).toEqual(['Moscow Mule', 'Saoko']);

    const byArtist = await queries.getSongs(null, { offset: 0, limit: 10, search: 'bad bunny' });
    expect(byArtist.items.map((track) => track.id)).toEqual(['s4']);

    const byTitle = await queries.getSongs(['music-a'], { offset: 0, limit: 10, search: 'mule' });
    expect(byTitle.total).toBe(0);
  });
});
