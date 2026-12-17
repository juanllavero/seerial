import type { MetadataProviderPort } from '@/api/v1/shared/application/ports/MetadataProviderPort';
import { TrackSelectionService } from '@/api/v1/shared/infrastructure/services/TrackSelectionService';
import { videoFileSyncService } from '@/api/v1/videos/application/services/VideoFileSyncService';
import {
  notificationService,
  useCases,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import logger from '@/utils/logger';
import type { Series } from '../../domain/Series';

const refreshMetadataLogger = logger.child({ category: 'Refresh Metadata' });

/**
 * Refreshes all the metadata of an existing series, including all its seasons and episodes.
 * It does not re-scan the files, it only uses the existing themdbId.
 * * @param seriesId The ID of the series in the local database.
 */
export class RefreshMetadataUseCase {
  constructor(private readonly metadataProvider: MetadataProviderPort) {}

  async execute(seriesId: string): Promise<void> {
    const series = await useCases.getSeriesById().execute(seriesId);
    if (!series) {
      refreshMetadataLogger.error(`Show not found: ${seriesId}`);
      return;
    }

    const library = await useCases.getLibrary().execute(series.libraryId);
    if (!library) {
      refreshMetadataLogger.error(`Library not found for show: ${series.name}`);
      return;
    }

    try {
      await this.setSeriesAnalyzing(series, true);

      // Update show metadata
      await this.metadataProvider.updateSeriesMetadata(series, library.language);

      // Update seasons and episodes metadata
      await this.refreshSeasonsAndEpisodes(series.id, series.themdbId, library.language, series);
    } catch (error) {
      refreshMetadataLogger.error(error, `Error refreshing show "${series.name}"`);
    } finally {
      // After the videos were saved above, and also when TMDB fails: the files don't need it
      await this.refreshFiles(series.id);
      await this.setSeriesAnalyzing(series, false);
      notificationService.mutateSeries(series);
      notificationService.mutateSeason();
      notificationService.mutateLibrary(library.id);
    }
  }

  private async refreshFiles(seriesId: string): Promise<void> {
    try {
      const files: string[] = [];
      for (const season of (await useCases.getSeasons().execute(seriesId)) ?? []) {
        for (const episode of (await useCases.getEpisodesBySeasonId().execute(season.id)) ?? []) {
          const video = await useCases.getVideoByEpisodeId().execute(episode.id);
          if (video) files.push(video.fileSrc);
        }
      }
      if ((await videoFileSyncService.syncFiles(files, { force: true })) > 0) {
        await TrackSelectionService.applyToSeries(seriesId);
      }
    } catch (error) {
      refreshMetadataLogger.error(error, `Error reading the files of series ${seriesId}`);
    }
  }

  private async setSeriesAnalyzing(series: Series, analyzing: boolean): Promise<void> {
    series.analyzingFiles = analyzing;
    await useCases.updateSeries().execute(series.id, series);
    notificationService.mutateSeries(series);
  }

  private async refreshSeasonsAndEpisodes(
    seriesId: string,
    themdbId: number,
    language: string,
    series: Series,
  ): Promise<void> {
    const seasons = await useCases.getSeasons().execute(seriesId);
    if (!seasons) return;

    for (const season of seasons) {
      await this.metadataProvider.updateSeasonMetadata(season, series);

      const seasonTMDb = await this.metadataProvider.getSeason(
        themdbId,
        season.seasonNumber,
        language,
      );

      const episodes = await useCases.getEpisodesBySeasonId().execute(season.id);
      if (!episodes) continue;

      for (const episode of episodes) {
        // Some episodes take their metadata from another one (a special of season 0)
        const sourceSeason =
          episode.metadataSeason != null
            ? await this.metadataProvider.getSeason(themdbId, episode.metadataSeason, language)
            : seasonTMDb;
        const sourceNumber = episode.metadataEpisode ?? episode.episodeNumber;
        const episodeTMDb = sourceSeason?.episodes?.find((e) => e.episode_number === sourceNumber);
        const video = await useCases.getVideoByEpisodeId().execute(episode.id);

        if (!episodeTMDb || !video) continue;

        await this.metadataProvider.updateEpisodeMetadata(episode, video, series, episodeTMDb);
      }
    }
  }
}
