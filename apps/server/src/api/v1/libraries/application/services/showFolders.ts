import path from 'node:path';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';

/** S01, Season 1, Temporada 1, Specials */
const SEASON_FOLDER = /^(s\d{1,3}|season\s*\d+|temporada\s*\d+|specials?|especiales)$/i;

type Files = Pick<FileSystemServicePort, 'getFilesInFolder' | 'isVideoFile' | 'getValidVideoFiles'>;

const subFolders = async (files: Files, folder: string) =>
  (await files.getFilesInFolder(folder))
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(folder, entry.name));

/**
 * The series of a folder that groups several ones ("Dragon Ball/Dragon Ball Z/S01"), or an empty
 * list when the folder is a series itself. It is a group when it has no videos nor season folders of
 * its own, and at least one of its folders has season folders.
 */
export async function findSeriesInGroupFolder(files: Files, folder: string): Promise<string[]> {
  const entries = await files.getFilesInFolder(folder);
  const isSeriesItself = entries.some((entry) =>
    entry.isDirectory()
      ? SEASON_FOLDER.test(entry.name)
      : files.isVideoFile(path.join(folder, entry.name)),
  );
  if (isSeriesItself) return [];

  const series: string[] = [];
  let hasSeasons = false;
  for (const child of await subFolders(files, folder)) {
    if ((await files.getValidVideoFiles(child)).length === 0) continue;
    series.push(child);
    const grandChildren = await subFolders(files, child);
    hasSeasons ||= grandChildren.some((item) => SEASON_FOLDER.test(path.basename(item)));
  }

  return hasSeasons ? series : [];
}

/**
 * Where a series folder that is no longer in its place is now: a folder with the same name, in the
 * root of a library or inside a folder of it, with at least one of its files in the same place.
 * Null when there is none, or more than one.
 */
export async function findMovedFolder(
  files: Files & Pick<FileSystemServicePort, 'isFile'>,
  roots: string[],
  oldFolder: string,
  oldFiles: string[],
  taken: Set<string>,
): Promise<string | null> {
  const name = path.basename(oldFolder).toLowerCase();
  const relativeFiles = oldFiles.map((file) => file.slice(oldFolder.length));
  const matches: string[] = [];

  const check = async (folder: string) => {
    if (path.basename(folder).toLowerCase() !== name || taken.has(folder)) return;
    for (const relative of relativeFiles) {
      if (await files.isFile(`${folder}${relative}`)) {
        matches.push(folder);
        return;
      }
    }
  };

  for (const root of roots) {
    for (const child of await subFolders(files, root)) {
      await check(child);
      for (const grandChild of await subFolders(files, child)) await check(grandChild);
    }
  }

  return matches.length === 1 ? matches[0] : null;
}
