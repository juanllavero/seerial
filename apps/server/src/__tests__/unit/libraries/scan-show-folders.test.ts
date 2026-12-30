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
}));
jest.mock('@/api/v1/libraries/application/services/relocateContent', () => ({
  relocateContent: jest.fn(),
}));

import path from 'node:path';
import { scanQueue } from '@/api/v1/libraries/application/services/ScanQueue';
import { ScanLibraryUseCase } from '@/api/v1/libraries/application/usecases/ScanLibraryUseCase';

const { useCases } = jest.requireMock('@/api/v1/shared/infrastructure/adapters/di/container');
const folders = jest.requireMock('@/api/v1/libraries/application/services/showFolders');

it('scans each series of a folder that groups them and adds them to its collection', async () => {
  const root = path.join('H:', 'Anime');
  const group = path.join(root, 'Dragon Ball');
  const series = path.join(group, 'Dragon Ball Z');
  const library = {
    id: 'lib',
    name: 'Anime',
    type: 'Shows',
    folders: [root],
    analyzedFiles: {},
    analyzedFolders: {} as Record<string, string>,
  };
  folders.findSeriesInGroupFolder.mockResolvedValue([series]);

  const scanSeries = jest.fn(async () => {
    library.analyzedFolders[series] = 'series';
  });
  const addSeries = jest.fn();
  const use = (execute: (...args: never[]) => unknown) => () => ({ execute });
  Object.assign(useCases, {
    getSeries: use(async () => []),
    getSeriesById: use(async () => ({ id: 'series', name: 'Dragon Ball Z', collectionId: null })),
    scanSeries: use(scanSeries),
    addCollection: use(async () => ({ id: 'collection' })),
    addSeriesToCollection: use(addSeries),
    getAllCollectionsInLibrary: use(async () => []),
  });

  const files = {
    isFolder: async () => true,
    isFile: async () => false,
    getFilesInFolder: async () => [
      { parentPath: root, name: 'Dragon Ball', isDirectory: () => true },
    ],
  };
  const libraries = { getById: async () => library, update: jest.fn() };

  await new ScanLibraryUseCase(files as never, libraries as never).execute(library as never, false);
  await scanQueue.idle();

  expect(scanSeries).toHaveBeenCalledWith(library, series);
  expect(addSeries).toHaveBeenCalledWith('collection', 'series');
});
