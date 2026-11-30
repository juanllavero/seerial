import fsPromises from 'node:fs/promises';
import path from 'node:path';
import type { CatalogTrack } from '@seerial/domain';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import logger from '@/utils/logger';
import type { ExternalAudioSourcePort } from '../../application/ports/ExternalAudioSourcePort';
import type { PriorityTaskQueue } from '../../application/services/PriorityTaskQueue';
import {
  pickBestSource,
  rankCandidates,
  type ScoredCandidate,
  type SourceCandidate,
  type SourceQuery,
} from '../../application/services/SourceMatching';
import { ExternalSourceModel } from '../persistence/models/ExternalSourceModel';

const audioLogger = logger.child({ category: 'CatalogAudio' });

const SEARCH_RESULTS = 8;
/** Streamed catalog audio kept on disk; the least recently played files go first */
const CACHE_MAX_BYTES = 3 * 1024 * 1024 * 1024;
const TEMP_PREFIX = '.tmp-';

function toQuery(track: CatalogTrack): SourceQuery {
  return {
    title: track.title,
    artists: track.artists.map((artist) => artist.name),
    duration: track.duration,
  };
}

function searchQueries(track: CatalogTrack): string[] {
  const artist = track.artists[0]?.name ?? '';
  return [`${artist} - ${track.title}`, `${artist} ${track.title} audio`];
}

/**
 * Finds the YouTube audio of catalog tracks and keeps it in a disk cache, so a song is downloaded
 * once and then streamed (and later added to the library) from there.
 */
export class ExternalAudioService {
  private readonly inFlight = new Map<string, Promise<string>>();
  private readonly resolving = new Map<string, Promise<ExternalSourceModel | null>>();

  constructor(
    private readonly source: ExternalAudioSourcePort,
    private readonly queue: PriorityTaskQueue,
  ) {}

  private get cacheDir(): string {
    return path.join(fileSystemService.resourcesPath, 'cache', 'external');
  }

  /** The YouTube video used for a track (searched once, then remembered) */
  resolveSource(track: CatalogTrack, priority: number): Promise<ExternalSourceModel | null> {
    const pending = this.resolving.get(track.id);
    if (pending) return pending;

    const job = (async () => {
      const existing = await ExternalSourceModel.findOne({ where: { catalogTrackId: track.id } });
      if (existing) return existing;

      let best: ScoredCandidate | null = null;
      for (const query of searchQueries(track)) {
        const candidates = await this.queue.run(priority, () =>
          this.source.search(query, SEARCH_RESULTS),
        );
        best = pickBestSource(toQuery(track), candidates);
        if (best) break;
      }
      if (!best) {
        audioLogger.warn({ trackId: track.id, title: track.title }, 'No YouTube source found');
        return null;
      }

      return ExternalSourceModel.save({
        catalogTrackId: track.id,
        videoId: best.candidate.videoId,
        title: best.candidate.title,
        channel: best.candidate.channel,
        duration: Math.round(best.candidate.duration),
        score: Math.round(best.score),
        manual: false,
        resolvedAt: Date.now(),
      });
    })().finally(() => this.resolving.delete(track.id));

    this.resolving.set(track.id, job);
    return job;
  }

  /** Possible sources of a track, best first (for "wrong source") */
  async listCandidates(track: CatalogTrack): Promise<ScoredCandidate[]> {
    const results = await Promise.all(
      searchQueries(track).map((query) =>
        this.queue.run(0, () => this.source.search(query, SEARCH_RESULTS)),
      ),
    );
    const unique = new Map<string, SourceCandidate>();
    for (const candidate of results.flat()) unique.set(candidate.videoId, candidate);
    return rankCandidates(toQuery(track), [...unique.values()]);
  }

  /** Uses another video for a track, for every user of the server */
  async setSource(track: CatalogTrack, candidate: SourceCandidate): Promise<void> {
    await ExternalSourceModel.save({
      catalogTrackId: track.id,
      videoId: candidate.videoId,
      title: candidate.title,
      channel: candidate.channel,
      duration: Math.round(candidate.duration),
      score: 0,
      manual: true,
      resolvedAt: Date.now(),
    });
  }

  /** Local file with the audio of a track; downloads it if it is not cached */
  async getAudioFile(track: CatalogTrack, priority: number): Promise<string> {
    const source = await this.resolveSource(track, priority);
    if (!source) throw new NotFoundException('No se encontró el audio de esta canción');

    const cached = await this.findCached(source.videoId);
    if (cached) {
      const now = new Date();
      await fsPromises.utimes(cached, now, now).catch(() => {});
      return cached;
    }

    let download = this.inFlight.get(source.videoId);
    if (!download) {
      download = this.queue
        .run(priority, () => this.download(source.videoId))
        .finally(() => this.inFlight.delete(source.videoId));
      this.inFlight.set(source.videoId, download);
    }
    return download;
  }

  private async findCached(videoId: string): Promise<string | null> {
    try {
      const files = await fsPromises.readdir(this.cacheDir);
      const file = files.find((name) => name.startsWith(`${videoId}.`));
      return file ? path.join(this.cacheDir, file) : null;
    } catch {
      return null;
    }
  }

  private async download(videoId: string): Promise<string> {
    // Downloaded apart and moved when complete: the cache never holds half a file
    const temporary = path.join(this.cacheDir, `${TEMP_PREFIX}${videoId}`);
    await fsPromises.rm(temporary, { recursive: true, force: true });
    try {
      const file = await this.source.download(videoId, temporary);
      const destination = path.join(this.cacheDir, path.basename(file));
      await fsPromises.rename(file, destination);
      void this.evict();
      return destination;
    } finally {
      await fsPromises.rm(temporary, { recursive: true, force: true }).catch(() => {});
    }
  }

  private async evict(): Promise<void> {
    try {
      const names = (await fsPromises.readdir(this.cacheDir)).filter(
        (name) => !name.startsWith(TEMP_PREFIX),
      );
      const files = await Promise.all(
        names.map(async (name) => {
          const filePath = path.join(this.cacheDir, name);
          const stats = await fsPromises.stat(filePath);
          return { filePath, size: stats.size, time: stats.mtimeMs };
        }),
      );
      let total = files.reduce((sum, file) => sum + file.size, 0);
      for (const file of files.sort((a, b) => a.time - b.time)) {
        if (total <= CACHE_MAX_BYTES) break;
        await fsPromises.rm(file.filePath, { force: true });
        total -= file.size;
      }
    } catch (error) {
      audioLogger.warn({ err: error }, 'Could not clean the catalog audio cache');
    }
  }
}
