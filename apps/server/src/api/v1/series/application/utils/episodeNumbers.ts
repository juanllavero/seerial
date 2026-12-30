import path from 'node:path';

/** S01, S1, Season 1, Temporada 1, with or without a name after the number */
const SEASON_FOLDER = /^(?:s|season|temporada)\s*(\d+)\b/i;
const SPECIALS_FOLDER = /^(specials?|especiales)$/i;

/** A tag that is the number of the episode: "[01]", "(12v2)", "[Ep 05]", "[S01E02]" */
const NUMBER_TAG = /^.\s*(?:(?:ep?|episode)\.?\s*)?\d{1,3}(?:v\d+)?\s*.$|s\d+\s*e\d+/i;

/**
 * The name of a file without the data of the release, whose numbers are not the ones of an
 * episode: "[BDrip 720p]", "(2009)", "1080p", "x265", "1920x1080"
 */
export function stripReleaseTags(name: string): string {
  return name
    .replace(/\[[^\]]*\]|\([^)]*\)/g, (tag) => (NUMBER_TAG.test(tag) ? tag : ' '))
    .replace(/(?<![a-z0-9])(\d{3,4}[pi]|[xh]\.?26[45]|\d{3,4}x\d{3,4}|10bits?)(?![a-z0-9])/gi, ' ')
    .trim();
}

function folderSeason(file: string): number | undefined {
  const folder = path.basename(path.dirname(file));
  if (SPECIALS_FOLDER.test(folder)) return 0;
  const match = SEASON_FOLDER.exec(folder);
  return match ? Number(match[1]) : undefined;
}

/**
 * The season of the files that only have a number and are numbered from 1 inside the folder of a
 * season ("S02/Name Part 2 - 01"). A folder with absolute numbers ("S02/Name - 053") gives none.
 */
export function seasonsFromFolders(
  files: string[],
  parse: (name: string) => [number, number?],
): Map<string, number> {
  const folders = new Map<string, { file: string; episode: number }[]>();
  for (const file of files) {
    const [episode, season] = parse(path.parse(file).name);
    if (Number.isNaN(episode) || season !== undefined) continue;
    const folder = path.dirname(file);
    folders.set(folder, [...(folders.get(folder) ?? []), { file, episode }]);
  }

  const seasons = new Map<string, number>();
  for (const entries of folders.values()) {
    const season = folderSeason(entries[0].file);
    // The first season is the same with both numberings
    if (season === undefined || season === 1) continue;
    if (Math.min(...entries.map((entry) => entry.episode)) > 1) continue;
    for (const { file } of entries) seasons.set(file, season);
  }
  return seasons;
}
