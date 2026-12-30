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
jest.mock('@/api/v1/shared/infrastructure/services/artwork/contentArtwork', () => ({
  syncContentImages: jest.fn(),
}));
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
jest.mock('@/api/v1/libraries/application/services/showFolders', () => ({
  findSeriesInGroupFolder: jest.fn(),
  findMovedFolder: jest.fn(),
}));
jest.mock('@/api/v1/libraries/application/services/moveSeriesFolder', () => ({
  moveSeriesFolder: jest.fn(),
}));

import path from 'node:path';
import { scanQueue } from '@/api/v1/libraries/application/services/ScanQueue';
import { ScanLibraryUseCase } from '@/api/v1/libraries/application/usecases/ScanLibraryUseCase';

const { useCases } = jest.requireMock('@/api/v1/shared/infrastructure/adapters/di/container');
const folders = jest.requireMock('@/api/v1/libraries/application/services/showFolders');
const { moveSeriesFolder } = jest.requireMock(
  '@/api/v1/libraries/application/services/moveSeriesFolder',
);

it('moves the series that were grouped in a folder and adds them to its collection', async () => {
  const root = path.join('H:', 'Anime');
  const group = path.join(root, 'Dragon Ball');
  const oldFolder = path.join(root, 'Dragon Ball Z');
  const newFolder = path.join(group, 'Dragon Ball Z');
  const oldFile = path.join(oldFolder, 'S01', '01.mkv');
  const newFile = path.join(newFolder, 'S01', '01.mkv');
  const library = {
    id: 'lib',
    name: 'Anime',
    type: 'Shows',
    folders: [root],
    analyzedFiles: { [oldFile]: 'episode' } as Record<string, string>,
    analyzedFolders: { [oldFolder]: 'series' } as Record<string, string>,
  };

  folders.findMovedFolder.mockResolvedValue(newFolder);
  folders.findSeriesInGroupFolder.mockResolvedValue([newFolder]);

  const deleted = jest.fn();
  const addSeries = jest.fn();
  const use = (execute: (...args: never[]) => unknown) => () => ({ execute });
  Object.assign(useCases, {
    deleteSeries: use(deleted),
    deleteEpisode: use(deleted),
    getSeries: use(async () => []),
    getSeriesById: use(async () => ({ id: 'series', name: 'Dragon Ball Z', collectionId: null })),
    scanSeries: use(jest.fn()),
    addCollection: use(async () => ({ id: 'collection' })),
    addSeriesToCollection: use(addSeries),
    getAllCollectionsInLibrary: use(async () => []),
  });

  const files = {
    // Only what is in the new place exists
    isFolder: async (value: string) => value !== oldFolder,
    isFile: async (value: string) => value === newFile,
    getFilesInFolder: async () => [
      { parentPath: root, name: 'Dragon Ball', isDirectory: () => true },
    ],
  };
  const libraries = {
    getById: async () => library,
    update: jest.fn(),
    addAnalyzedFile: jest.fn(),
    removeAnalyzedFile: jest.fn(),
    addAnalyzedFolder: jest.fn(),
    removeAnalyzedFolder: jest.fn(),
  };

  await new ScanLibraryUseCase(files as never, libraries as never).execute(library as never, false);
  await scanQueue.idle();

  expect(moveSeriesFolder).toHaveBeenCalledWith('series', oldFolder, newFolder);
  expect(library.analyzedFolders).toEqual({ [newFolder]: 'series' });
  expect(library.analyzedFiles).toEqual({ [newFile]: 'episode' });
  expect(addSeries).toHaveBeenCalledWith('collection', 'series');
  expect(deleted).not.toHaveBeenCalled();
});
