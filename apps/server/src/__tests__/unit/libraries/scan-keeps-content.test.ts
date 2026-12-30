jest.mock('@/utils/logger', () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), child: jest.fn() },
}));
jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  notificationService: { broadcast: jest.fn(), mutateLibrary: jest.fn() },
}));
jest.mock('@/api/v1/shared/infrastructure/services/TrackSelectionService', () => ({
  TrackSelectionService: { applyToLibrary: jest.fn() },
}));
// What happens to replaced files has its own tests
jest.mock('@/api/v1/libraries/application/services/ReplacementReconciler', () => ({
  ReplacementReconciler: jest.fn(() => ({ execute: jest.fn() })),
}));
jest.mock('@/api/v1/videos/application/services/VideoFileSyncService', () => ({
  videoFileSyncService: { syncFiles: jest.fn() },
}));
jest.mock('node:fs/promises', () => ({
  ...jest.requireActual('node:fs/promises'),
  realpath: async (value: string) => value,
}));

jest.mock('@/api/v1/libraries/application/services/relocateContent', () => ({
  relocateContent: jest.fn(),
}));

import { scanQueue } from '@/api/v1/libraries/application/services/ScanQueue';
import { ScanLibraryUseCase } from '@/api/v1/libraries/application/usecases/ScanLibraryUseCase';

const { useCases } = jest.requireMock('@/api/v1/shared/infrastructure/adapters/di/container');

type Type = 'Music' | 'Movies' | 'Shows';

const root = 'H:/Library';
const folder = `${root}/Item`;
const oldFile = `${folder}/old name.ext`;
const newFile = `${folder}/new name.ext`;

/**
 * A library with one album, movie or series whose only file was `oldFile`. The scan is faked like
 * the real ones behave: it adds the files it finds to the content of the folder, and creates that
 * content again (with another id, without what the user edited) when it does not exist.
 */
async function rescan(type: Type, disk: { folderExists: boolean; files: string[] }) {
  let content: { id: string; folder: string; files: string[] } | null = {
    id: 'original',
    folder,
    files: [oldFile],
  };
  const library = {
    id: 'lib',
    name: 'Library',
    type,
    folders: [root],
    analyzedFiles: { [oldFile]: 'file-id' } as Record<string, string>,
    analyzedFolders: (type === 'Music' ? {} : { [folder]: 'original' }) as Record<string, string>,
  };

  const use = (execute: (...args: never[]) => unknown) => () => ({ execute });
  const deleteFile = use(async () => {
    if (content) content.files = content.files.filter((file) => file !== oldFile);
  });
  const deleteContent = use(async () => {
    content = null;
  });
  const scan = use(async () => {
    if (disk.files.length === 0) return;
    content ??= { id: 'recreated', folder, files: [] };
    content.files = [...disk.files];
  });
  const songs = () => (content?.files ?? []).map((fileSrc) => ({ fileSrc }));

  Object.assign(useCases, {
    deleteSong: deleteFile,
    deleteVideo: deleteFile,
    deleteEpisode: deleteFile,
    deleteAlbum: deleteContent,
    deleteMovie: deleteContent,
    deleteSeries: deleteContent,
    getAlbums: use(async () => (content ? [content] : [])),
    getMovies: use(async () => (content ? [content] : [])),
    getSeries: use(async () =>
      content
        ? [{ ...content, seasons: [{ episodes: songs().map((video) => ({ video })) }] }]
        : [],
    ),
    getSongsByAlbum: use(async () => songs()),
    getVideoByMovieId: use(async () => songs()),
    getSeriesById: use(async () => (content ? { name: 'Item' } : null)),
    getPlayListsByLibrary: use(async () => []),
    getAllCollectionsInLibrary: use(async () => []),
    scanMusic: scan,
    scanMovie: scan,
    scanSeries: scan,
  });

  const files = {
    isFolder: async (value: string) => value === root || (value === folder && disk.folderExists),
    isFile: async (value: string) => disk.files.includes(value),
    getFilesInFolder: async () =>
      disk.folderExists
        ? [{ parentPath: root, name: 'Item', isDirectory: () => true }]
        : [],
  };
  const libraries = {
    getById: async () => library,
    update: jest.fn(),
    removeAnalyzedFile: jest.fn(),
    removeAnalyzedFolder: jest.fn(),
  };

  await new ScanLibraryUseCase(files as never, libraries as never).execute(library as never, false);
  await scanQueue.idle();

  return content as { id: string; files: string[] } | null;
}

describe.each<Type>(['Music', 'Movies', 'Shows'])('rescan of a %s library', (type) => {
  it('keeps the content when all its files were renamed or replaced', async () => {
    await expect(rescan(type, { folderExists: true, files: [newFile] })).resolves.toMatchObject({
      id: 'original',
    });
  });

  it('keeps the content when nothing changed', async () => {
    await expect(rescan(type, { folderExists: true, files: [oldFile] })).resolves.toMatchObject({
      id: 'original',
    });
  });

  it('removes the content when its folder is gone', async () => {
    await expect(rescan(type, { folderExists: false, files: [] })).resolves.toBeNull();
  });

  it('removes the content when its folder is still there but has no files left', async () => {
    await expect(rescan(type, { folderExists: true, files: [] })).resolves.toBeNull();
  });
});

describe('rescan of a movie loose in the root of the library', () => {
  it.each([
    ['keeps it while its file is there', true, 0],
    ['removes it when its file is gone', false, 1],
  ])('%s', async (_name, exists, deletions) => {
    const file = `${root}/Perfect Blue (1997).mkv`;
    const deleteMovie = jest.fn();
    const use = (execute: (...args: never[]) => unknown) => () => ({ execute });
    Object.assign(useCases, {
      deleteMovie: use(deleteMovie),
      deleteVideo: use(jest.fn()),
      getMovies: use(async () => []),
      getAllCollectionsInLibrary: use(async () => []),
      scanMovie: use(jest.fn()),
    });
    const library = {
      id: 'lib',
      name: 'Library',
      type: 'Movies',
      folders: [root],
      analyzedFiles: {},
      analyzedFolders: { [file]: 'loose' },
    };
    const files = {
      isFolder: async (value: string) => value === root,
      isFile: async (value: string) => exists && value === file,
      getFilesInFolder: async () => [],
    };
    const libraries = {
      getById: async () => library,
      update: jest.fn(),
      removeAnalyzedFile: jest.fn(),
      removeAnalyzedFolder: jest.fn(),
    };

    await new ScanLibraryUseCase(files as never, libraries as never).execute(
      library as never,
      false,
    );
    await scanQueue.idle();

    expect(deleteMovie).toHaveBeenCalledTimes(deletions);
  });
});
