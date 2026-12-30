import type { Episode, TvSeasonResponse } from 'moviedb-promise';

/** Time between two episodes that separates two seasons (or parts) */
const SEASON_BREAK_DAYS = 30;

export interface SeasonNumber {
  season: number;
  episode: number;
}

/**
 * The episode of TMDB of a later season that TMDB lists inside its only one, as it does with many
 * anime: "S02E01" is the episode after the last one of the first season.
 *
 * @param numbers Season and episode of the files of the series
 */
export function matchMergedSeason(
  seasonsMetadata: TvSeasonResponse[],
  numbers: SeasonNumber[],
  { season, episode }: SeasonNumber,
): Episode | null {
  const standard = seasonsMetadata.filter((item) => (item.season_number ?? 0) > 0);
  if (season < 2 || standard.length !== 1) return null;
  const episodes = standard[0].episodes ?? [];

  // Without all the previous seasons there is no way to know how many episodes they have
  let previous = 0;
  for (let number = 1; number < season; number++) {
    const found = numbers.filter((item) => item.season === number).map((item) => item.episode);
    if (found.length === 0) return null;
    // Numbered from the beginning of the series (S02E25) or of the season (S02E01)
    const last = Math.max(...found);
    previous = last > previous ? last : previous + last;
  }

  const absolute = episode > previous ? episode : previous + episode;
  // A new season starts after a break: otherwise the files of a previous one are not complete
  const before = episodes[previous - 1]?.air_date;
  const after = episodes[previous]?.air_date;
  if (!before || !after) return null;
  if (Date.parse(after) - Date.parse(before) < SEASON_BREAK_DAYS * 86_400_000) return null;

  return episodes[absolute - 1] ?? null;
}
