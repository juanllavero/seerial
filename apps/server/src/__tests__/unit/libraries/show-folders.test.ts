import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findSeriesInGroupFolder } from '@/api/v1/libraries/application/services/showFolders';

const isVideoFile = (file: string) => file.endsWith('.mkv');

const files = {
  isVideoFile,
  getFilesInFolder: async (folder: string) => fs.readdirSync(folder, { withFileTypes: true }),
  // Like the real one: the folder and its direct subfolders
  getValidVideoFiles: async (folder: string) =>
    fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(folder, entry.name);
      if (entry.isFile()) return isVideoFile(full) ? [full] : [];
      return fs
        .readdirSync(full)
        .filter(isVideoFile)
        .map((name) => path.join(full, name));
    }),
};

describe('series folders', () => {
  let root: string;
  const add = (...parts: string[]) => {
    const file = path.join(root, ...parts);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '');
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'show-folders-'));
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('finds the series of a folder that groups them', async () => {
    add('Dragon Ball', 'poster.jpg');
    add('Dragon Ball', 'Dragon Ball GT', 'S01', 'a.mkv');
    add('Dragon Ball', 'Dragon Ball Z', 'S01', 'b.mkv');

    await expect(findSeriesInGroupFolder(files, path.join(root, 'Dragon Ball'))).resolves.toEqual([
      path.join(root, 'Dragon Ball', 'Dragon Ball GT'),
      path.join(root, 'Dragon Ball', 'Dragon Ball Z'),
    ]);
  });

  it('takes a folder with a single series without seasons as a group', async () => {
    add('Collection', 'Series', 'a.mkv');
    const group = path.join(root, 'Collection');

    await expect(findSeriesInGroupFolder(files, group)).resolves.toEqual([
      path.join(group, 'Series'),
    ]);
  });

  it.each([
    [
      ['Series', 'S01', 'a.mkv'],
      ['Series', 'Other', 'b.mkv'],
    ],
    [['Series', 'S1', 'a.mkv']],
    [['Series', 'Season 1 - The beginning', 'a.mkv']],
    [
      ['Series', 'a.mkv'],
      ['Series', 'Other', 'b.mkv'],
    ],
    [
      ['Series', 'Extras', 'a.mkv'],
      ['Series', 'OVA', 'b.mkv'],
      ['Series', 'Specials', 'c.mkv'],
    ],
  ])('does not split a series (%s)', async (...paths) => {
    for (const parts of paths) add(...parts);

    await expect(findSeriesInGroupFolder(files, path.join(root, 'Series'))).resolves.toEqual([]);
  });
});
