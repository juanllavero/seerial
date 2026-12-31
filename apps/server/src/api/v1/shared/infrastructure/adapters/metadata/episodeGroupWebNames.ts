import { load } from 'cheerio';
import logger from '@/utils/logger';

const webNamesLogger = logger.child({ category: 'Metadata' });

const WEB_URL = 'https://www.themoviedb.org';

/**
 * Names of the groups of an episode group in a language, by group id. The API of TMDB only gives
 * the original ones: their translations are only shown by its website. Empty when the page cannot
 * be read, so the names of the API are used.
 */
export async function fetchEpisodeGroupWebNames(
  showId: number,
  episodeGroupId: string,
  language: string,
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const path = `/tv/${showId}/episode_group/${encodeURIComponent(episodeGroupId)}`;

  try {
    const response = await fetch(`${WEB_URL}${path}?language=${encodeURIComponent(language)}`, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`TMDB answered ${response.status}`);

    const $ = load(await response.text());
    $('h2 a[href*="/group/"]').each((_, link) => {
      const groupId = /\/group\/([a-f0-9]+)/.exec($(link).attr('href') ?? '')?.[1];
      const name = $(link).text().trim();
      if (groupId && name) names.set(groupId, name);
    });

    if (names.size === 0) {
      webNamesLogger.warn({ episodeGroupId }, 'No group names found in the page of TMDB');
    }
  } catch (error) {
    webNamesLogger.warn({ error, episodeGroupId }, 'Failed to read the group names from TMDB');
  }

  return names;
}
