import type { LibrariesRepositoryPort } from '@/api/v1/libraries/application/ports/LibrariesRepositoryPort';
import type { SeasonsRepositoryPort } from '@/api/v1/seasons/application/ports/SeasonsRepositoryPort';
import type { MetadataProviderPort } from '@/api/v1/shared/application/ports/MetadataProviderPort';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';
import { changeIdentificationShow } from '@/api/v1/shared/infrastructure/services/FileSearchService';
import logger from '@/utils/logger';
import { applyEpisodeGroupNames } from '../services/applyEpisodeGroupNames';
import type { SeriesRepositoryPort } from '../ports/SeriesRepositoryPort';

export class UpdateEpisodeGroupUseCase {
  constructor(
    private readonly seriesRepo: SeriesRepositoryPort,
    private readonly seasonsRepo: SeasonsRepositoryPort,
    private readonly librariesRepo: LibrariesRepositoryPort,
    private readonly metadataProvider: MetadataProviderPort,
    private readonly notificationService: NotificationServicePort,
  ) {}

  async execute(id: string, themdbId: number, episodeGroupId: string): Promise<void> {
    if (await this.renameSeasons(id, themdbId, episodeGroupId)) return;

    // Takes long: the clients are told when it ends
    Promise.resolve(changeIdentificationShow(id, themdbId, episodeGroupId)).catch((error) =>
      logger.error({ error, id, themdbId, episodeGroupId }, 'Failed to change the episode group'),
    );
  }

  /**
   * Choosing the group the series already has only reads the names of its seasons again: the
   * seasons and episodes stay as they are. False when the series has to be analyzed.
   */
  private async renameSeasons(
    id: string,
    themdbId: number,
    episodeGroupId: string,
  ): Promise<boolean> {
    const series = await this.seriesRepo.findById(id);
    if (series?.episodeGroupId !== episodeGroupId || series.themdbId !== themdbId) return false;

    // Without seasons, a previous change did not finish
    const seasons = await this.seasonsRepo.findSeasonsBySeriesId(id);
    if (!seasons?.length) return false;

    const library = await this.librariesRepo.getById(series.libraryId);
    const episodesGroup = await this.metadataProvider.getEpisodeGroup(episodeGroupId, {
      showId: themdbId,
      language: library?.language ?? '',
    });
    if (!episodesGroup?.groups) throw new Error(`Episode group ${episodeGroupId} not available`);

    await applyEpisodeGroupNames(seasons, episodesGroup, this.seasonsRepo);
    this.notificationService.broadcast(JSON.stringify({ header: 'CONTENT_REPLACED' }));
    return true;
  }
}
