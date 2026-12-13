import 'reflect-metadata';
import type { CatalogAlbum, CatalogArtist, CatalogTrack } from '@seerial/domain';
import { AlbumArtistModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumArtistModel';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { ArtistModel } from '@/api/v1/artists/infrastructure/persistence/models/ArtistModel';
import { CatalogLinkModel } from '@/api/v1/catalog/infrastructure/persistence/models/CatalogLinkModel';
import { LibraryMatcherImpl } from '@/api/v1/catalog/infrastructure/persistence/repositories/LibraryMatcherImpl';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { RecordPlaysUseCase } from '@/api/v1/music/application/usecases/RecordPlaysUseCase';
import { PlayHistoryRepositoryImpl } from '@/api/v1/music/infrastructure/persistence/repositories/PlayHistoryRepositoryImpl';
import { PlayListModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListModel';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';
import { AccessControlService } from '@/api/v1/shared/infrastructure/services/AccessControlService';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import type { UserDTO } from '@/api/v1/users/application/dtos/UserDTOs';
import { LibraryTypes } from '@/data/interfaces/Media';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

const history = new PlayHistoryRepositoryImpl();
const matcher = new LibraryMatcherImpl();

beforeAll(async () => {
  DatabaseManager.dataSource = await getTestDataSource();
});

afterAll(async () => {
  await closeTestDataSource();
});

beforeEach(async () => {
  await clearAllTables(await getTestDataSource());
  matcher.invalidate();
});

const user = (id: string, type: 'admin' | 'normal' = 'normal') =>
  ({ id, username: id, type, allowDownloads: true }) as unknown as UserDTO;

describe('play history', () => {
  it('stores plays and lists the recently played contexts without repeating them', async () => {
    const record = new RecordPlaysUseCase(history);
    const now = Date.now();
    const album = { type: 'album' as const, id: 'album-1', title: 'Motomami', subtitle: 'ROSALÍA' };
    const playlist = { type: 'playlist' as const, id: 'pl-1', title: 'Gym' };

    const stored = await record.execute('user-1', [
      {
        songId: 's1',
        playedAt: now - 3000,
        playedMs: 60000,
        completed: true,
        artists: ['ROSALÍA'],
        context: album,
      },
      {
        songId: 's2',
        playedAt: now - 2000,
        playedMs: 60000,
        completed: true,
        artists: ['ROSALÍA'],
        context: playlist,
      },
      {
        songId: 's3',
        playedAt: now - 1000,
        playedMs: 30000,
        completed: false,
        artists: ['Bad Bunny'],
        context: album,
      },
      // Ignored: no song, and a play from the future
      { playedAt: now, playedMs: 1, completed: false },
      { songId: 's4', playedAt: now + 3_600_000, playedMs: 1, completed: false },
    ]);
    expect(stored).toBe(3);

    const recent = await history.getRecentlyPlayed('user-1', 10);
    expect(recent.map((item) => item.id)).toEqual(['album-1', 'pl-1']);
    expect(recent[0]).toMatchObject({ type: 'album', title: 'Motomami', subtitle: 'ROSALÍA' });

    expect(await history.getTopArtists('user-1', 30, 5)).toEqual(['ROSALÍA', 'Bad Bunny']);
    expect(await history.getRecentlyPlayed('someone-else', 10)).toEqual([]);

    await history.clear('user-1');
    expect(await history.getRecentlyPlayed('user-1', 10)).toEqual([]);
  });
});

describe('library matcher', () => {
  async function seedLibrary() {
    const base = { language: 'en', folders: [], order: 0, hidden: false, type: LibraryTypes.MUSIC };
    await LibraryModel.save({ ...base, id: 'music-a', name: 'A' });
    await LibraryModel.save({ ...base, id: 'music-b', name: 'B' });
    await ArtistModel.save({ id: 'artist-1', name: 'ROSALÍA' });
    await AlbumModel.save({ id: 'album-1', libraryId: 'music-a', title: 'MOTOMAMI', folder: '/a' });
    await AlbumModel.save({
      id: 'album-2',
      libraryId: 'music-b',
      title: 'El Mal Querer',
      folder: '/b',
    });
    await AlbumArtistModel.save({ id: 'aa-1', albumId: 'album-1', artistId: 'artist-1' });
    await AlbumArtistModel.save({ id: 'aa-2', albumId: 'album-2', artistId: 'artist-1' });
    await SongModel.save({
      id: 's1',
      albumId: 'album-1',
      title: 'SAOKO',
      duration: 137,
      fileSrc: '/a/1.flac',
      artists: [],
    });
    await SongModel.save({
      id: 's2',
      albumId: 'album-2',
      title: 'MALAMENTE (Cap.1: Augurio)',
      duration: 150,
      fileSrc: '/b/1.flac',
      artists: ['Rosalía'],
    });
  }

  const track = (id: string, title: string, duration: number): CatalogTrack => ({
    id,
    title,
    artists: [{ id: '554792', name: 'ROSALÍA' }],
    albumId: null,
    albumTitle: null,
    coverUrl: null,
    duration,
    trackNumber: 1,
    discNumber: 1,
    explicit: false,
    libraryMatch: null,
  });

  it('finds catalog tracks, albums and artists that are already in the library', async () => {
    await seedLibrary();

    const tracks = await matcher.matchTracks(
      [track('t1', 'Saoko', 138), track('t2', 'Saoko', 200), track('t3', 'Candy', 193)],
      null,
    );
    expect(tracks.map((item) => item.libraryMatch)).toEqual([{ songId: 's1' }, null, null]);

    const albums = await matcher.matchAlbums(
      [{ id: 'c1', title: 'Motomami', artist: { id: '554792', name: 'Rosalía' } } as CatalogAlbum],
      null,
    );
    expect(albums[0].libraryMatch).toEqual({ albumId: 'album-1' });

    const artists = await matcher.matchArtists(
      [{ id: '554792', name: 'Rosalia' } as CatalogArtist],
      null,
    );
    expect(artists[0].libraryMatch).toEqual({ artistId: 'artist-1' });
    expect(await matcher.getLibraryArtistNames(['music-b'])).toEqual(['ROSALÍA']);
  });

  it('finds the album song of a song that has no album', async () => {
    await seedLibrary();
    matcher.invalidate();

    await expect(
      matcher.findAlbumSongs({ title: 'Saoko', artists: ['Rosalia'], duration: 137 }),
    ).resolves.toEqual([{ songId: 's1', albumId: 'album-1' }]);
    await expect(
      matcher.findAlbumSongs({ title: 'Saoko', artists: ['Someone else'] }),
    ).resolves.toEqual([]);
  });

  it('respects the libraries the user can read and the links of imported songs', async () => {
    await seedLibrary();
    await CatalogLinkModel.save({
      catalogTrackId: 'linked',
      songId: 's2',
      catalogAlbumId: null,
      albumId: 'album-2',
    });

    const [hidden] = await matcher.matchTracks([track('t1', 'Saoko', 137)], ['music-b']);
    expect(hidden.libraryMatch).toBeNull();

    const [linked] = await matcher.matchTracks([track('linked', 'Another title', 10)], null);
    expect(linked.libraryMatch).toEqual({ songId: 's2' });
  });
});

describe('playlist ownership', () => {
  it('lets users read and edit the playlists they created, but not the others', async () => {
    await PlayListModel.save({ id: 'mine', title: 'Mine', userId: 'user-1' });
    await PlayListModel.save({ id: 'theirs', title: 'Theirs', userId: 'user-2' });

    expect(await AccessControlService.canAccessPlayList(user('user-1'), 'mine')).toBe(true);
    expect(await AccessControlService.canAccessPlayList(user('user-1'), 'theirs')).toBe(false);
    expect(await AccessControlService.canEditPlayList(user('user-1'), 'mine')).toBe(true);
    expect(await AccessControlService.canEditPlayList(user('user-1'), 'theirs')).toBe(false);
    expect(await AccessControlService.canEditPlayList(user('admin', 'admin'), 'theirs')).toBe(true);

    const visible = await AccessControlService.filterReadablePlayLists(user('user-1'), [
      { id: 'mine', userId: 'user-1' },
      { id: 'theirs', userId: 'user-2' },
    ]);
    expect(visible.map((playList) => playList.id)).toEqual(['mine']);
  });
});
