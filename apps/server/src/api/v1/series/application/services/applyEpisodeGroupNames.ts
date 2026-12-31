import type { EpisodeGroupResponse } from 'moviedb-promise';
import type { SeasonsRepositoryPort } from '@/api/v1/seasons/application/ports/SeasonsRepositoryPort';
import type { Season } from '@/api/v1/seasons/domain/Season';

/** Names each season after its group of the episode group. A locked name is never changed */
export async function applyEpisodeGroupNames(
  seasons: Season[],
  episodesGroup: EpisodeGroupResponse,
  seasonsRepo: SeasonsRepositoryPort,
): Promise<void> {
  for (const season of seasons) {
    if (season.nameLock) continue;

    const group = episodesGroup.groups?.find((g) => g.order === season.seasonNumber);
    if (group?.name && season.name !== group.name) {
      season.name = group.name;
      await seasonsRepo.update(season.id, season);
    }
  }
}
