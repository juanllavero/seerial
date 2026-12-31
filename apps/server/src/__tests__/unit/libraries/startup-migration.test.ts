import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let folder: string;
jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  fileSystemService: { getExternalPath: (file: string) => path.join(folder, file) },
}));

import { runStartupMigration } from '@/api/v1/shared/infrastructure/services/artwork/runStartupMigration';

describe('runStartupMigration', () => {
  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'startup-migration-'));
  });
  afterEach(() => fs.rmSync(folder, { recursive: true, force: true }));

  it('runs completely once, and never again when nothing was left', async () => {
    const migrate = jest.fn(async () => ({ pending: [] as string[] }));

    await runStartupMigration('artwork', migrate);
    await runStartupMigration('artwork', migrate);

    expect(migrate).toHaveBeenCalledTimes(1);
    expect(migrate).toHaveBeenCalledWith(undefined);
  });

  it('retries only the contents left pending until they are done', async () => {
    const migrate = jest
      .fn()
      .mockResolvedValueOnce({ pending: ['a', 'b'] })
      .mockResolvedValueOnce({ pending: [] });

    for (let start = 0; start < 3; start++) await runStartupMigration('artwork', migrate);

    expect(migrate).toHaveBeenCalledTimes(2);
    expect(migrate).toHaveBeenLastCalledWith(new Set(['a', 'b']));
  });

  it('runs again in the next start when it was interrupted', async () => {
    const migrate = jest
      .fn()
      .mockRejectedValueOnce(new Error('closed'))
      .mockResolvedValueOnce({ pending: [] });

    await expect(runStartupMigration('themes', migrate)).rejects.toThrow('closed');
    await runStartupMigration('themes', migrate);

    expect(migrate).toHaveBeenLastCalledWith(undefined);
  });
});
