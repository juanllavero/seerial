import path from 'node:path';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import { isThemeVideoFile } from '@/api/v1/shared/infrastructure/services/artwork/themeFileNames';

/** S01, S1, Season 1, Temporada 1, with or without a name after the number */
const SEASON_FOLDER = /^(s|season|temporada)\s*\d+\b/i;

/** Parts of a series that are not numbered seasons */
const SERIES_PART_FOLDER =
  /^(specials?|especiales|ovas?|oads?|extras?|featurettes|trailers|behind the scenes|deleted scenes|interviews|shorts|media)$/i;

type Files = Pick<FileSystemServicePort, 'getFilesInFolder' | 'isVideoFile' | 'getValidVideoFiles'>;

/**
 * The series of a folder that groups several ones ("Dragon Ball/Dragon Ball Z"), or an empty list
 * when the folder is a series itself: it has videos or season folders of its own. Any other folder
 * with videos inside it is a series of the group.
 */
export async function findSeriesInGroupFolder(files: Files, folder: string): Promise<string[]> {
  const entries = await files.getFilesInFolder(folder);
  const isSeriesItself = entries.some((entry) => {
    if (entry.isDirectory()) return SEASON_FOLDER.test(entry.name);
    const file = path.join(folder, entry.name);
    return files.isVideoFile(file) && !isThemeVideoFile(file);
  });
  if (isSeriesItself) return [];

  const series: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || SERIES_PART_FOLDER.test(entry.name)) continue;
    const child = path.join(folder, entry.name);
    if ((await files.getValidVideoFiles(child)).length > 0) series.push(child);
  }
  return series;
}
