import fsPromises from 'node:fs/promises';
import path from 'node:path';
import type { CatalogTrack } from '@seerial/domain';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { executeFfmpeg } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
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
import { type GrowingFile, patchAudioHeader, readFileSegmentIndex } from './GrowingAudio';

const audioLogger = logger.child({ category: 'CatalogAudio' });

const SEARCH_RESULTS = 8;
/** Streamed catalog audio kept on disk; the least recently played files go first */
const CACHE_MAX_BYTES = 3 * 1024 * 1024 * 1024;
const TEMP_PREFIX = '.tmp-';
/** Files as downloaded, streamed while they arrive. Kept as long as their stream URLs live */
const RAW_FOLDER = 'raw';
const RAW_TTL_MS = 12 * 60 * 60 * 1000;
const HEADER_POLL_MS = 40;

interface Download {
  /** The final file in the cache */
  done: Promise<string>;
  /** Resolves when the file can be played while downloading, `null` if it cannot */
  playable: Promise<GrowingFile | null>;
}

export type PlayableAudio = { file: string } | { growing: GrowingFile };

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
  private readonly inFlight = new Map<string, Download>();
  /** Raw files being written or already handed to a player, by path */
  private readonly growing = new Map<string, GrowingFile>();
  private rawCleared: Promise<void> | null = null;
  private readonly resolving = new Map<
    string,
    { priority: number; job: Promise<ExternalSourceModel | null> }
  >();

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
    if (pending) {
      // The searches still to be queued also take the new priority
      pending.priority = Math.min(pending.priority, priority);
      for (const query of searchQueries(track)) this.queue.promote(`search:${query}`, priority);
      return pending.job;
    }

    const state = { priority };
    const job = (async () => {
      const existing = await ExternalSourceModel.findOne({ where: { catalogTrackId: track.id } });
      if (existing) return existing;

      let best: ScoredCandidate | null = null;
      for (const query of searchQueries(track)) {
        const candidates = await this.queue.run(
          state.priority,
          () => this.source.search(query, SEARCH_RESULTS),
          `search:${query}`,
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

    this.resolving.set(track.id, Object.assign(state, { job }));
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
    const audio = await this.open(track, priority);
    return 'file' in audio ? audio.file : audio.download.done;
  }

  /** Like `getAudioFile`, but answers as soon as the download can be played */
  async getPlayableAudio(track: CatalogTrack, priority: number): Promise<PlayableAudio> {
    const audio = await this.open(track, priority);
    if ('file' in audio) return audio;
    const growing = await audio.download.playable;
    return growing ? { growing } : { file: await audio.download.done };
  }

  /** The download behind a stream path, while that file is still incomplete */
  getGrowingFile(filePath: string): GrowingFile | null {
    const file = this.growing.get(filePath);
    return file && !file.finished() && !file.failed() ? file : null;
  }

  private async open(
    track: CatalogTrack,
    priority: number,
  ): Promise<{ file: string } | { download: Download }> {
    const source = await this.resolveSource(track, priority);
    if (!source) throw new NotFoundException('No se encontró el audio de esta canción');

    const cached = await this.findCached(source.videoId);
    if (cached) {
      const now = new Date();
      await fsPromises.utimes(cached, now, now).catch(() => {});
      return { file: cached };
    }

    const key = `download:${source.videoId}`;
    const pending = this.inFlight.get(source.videoId);
    if (pending) {
      this.queue.promote(key, priority);
      return { download: pending };
    }

    let announce: (file: GrowingFile | null) => void = () => {};
    const playable = new Promise<GrowingFile | null>((resolve) => {
      announce = resolve;
    });
    const done = this.queue
      .run(priority, () => this.download(source.videoId, announce), key)
      .finally(() => {
        this.inFlight.delete(source.videoId);
        // Not announced (nothing to stream): the player gets the final file
        announce(null);
      });
    // Reported to whoever awaits it
    done.catch(() => {});

    const download = { done, playable };
    this.inFlight.set(source.videoId, download);
    return { download };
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

  private async download(
    videoId: string,
    announce: (file: GrowingFile | null) => void,
  ): Promise<string> {
    const rawRoot = path.join(this.cacheDir, RAW_FOLDER);
    // Whatever a previous run of the server left half downloaded
    this.rawCleared ??= fsPromises.rm(rawRoot, { recursive: true, force: true });
    await this.rawCleared;

    const folder = path.join(rawRoot, videoId);
    await fsPromises.rm(folder, { recursive: true, force: true });

    let state: 'running' | 'done' | 'failed' = 'running';
    let rawPath: string | null = null;
    try {
      const file = await this.source.download(videoId, folder, ({ path: target, ...info }) => {
        const { totalBytes, streamable } = info;
        if (!streamable || !totalBytes) return;
        rawPath = target;
        void (async () => {
          while (state === 'running') {
            const patched = await patchAudioHeader(target);
            const index = patched ? await readFileSegmentIndex(target) : undefined;
            if (index !== undefined) {
              const growing: GrowingFile = {
                path: target,
                totalBytes,
                segmented: index !== null,
                finished: () => state === 'done',
                failed: () => state === 'failed',
              };
              this.growing.set(target, growing);
              announce(growing);
              return;
            }
            await new Promise((resolve) => setTimeout(resolve, HEADER_POLL_MS));
          }
        })().catch((error: unknown) =>
          audioLogger.warn({ err: error, videoId }, 'Could not stream while downloading'),
        );
      });
      state = 'done';

      const destination = path.join(this.cacheDir, path.basename(file));
      await this.finalize(file, destination);
      // Nobody is playing the raw file: the cache copy is enough
      if (!rawPath || !this.growing.has(rawPath)) {
        await fsPromises.rm(folder, { recursive: true, force: true });
      }
      void this.evict();
      return destination;
    } catch (error) {
      state = 'failed';
      if (rawPath) this.growing.delete(rawPath);
      await fsPromises.rm(folder, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
  }

  /**
   * The cache copy: a regular MP4 (it is also what gets added to the library). It is written
   * apart and moved when complete, so the cache never holds half a file.
   */
  private async finalize(file: string, destination: string): Promise<void> {
    const temporary = path.join(this.cacheDir, `${TEMP_PREFIX}${path.basename(destination)}`);
    try {
      if (path.extname(file) === '.m4a') {
        await patchAudioHeader(file);
        await executeFfmpeg(['-y', '-i', file, '-c', 'copy', '-movflags', '+faststart', temporary]);
      } else {
        await fsPromises.copyFile(file, temporary);
      }
      await fsPromises.rename(temporary, destination);
    } finally {
      await fsPromises.rm(temporary, { force: true }).catch(() => {});
    }
  }

  private async evictRaw(): Promise<void> {
    for (const [filePath, file] of this.growing) {
      if (!file.finished()) continue;
      const stats = await fsPromises.stat(filePath).catch(() => null);
      if (stats && Date.now() - stats.mtimeMs < RAW_TTL_MS) continue;
      this.growing.delete(filePath);
      await fsPromises.rm(path.dirname(filePath), { recursive: true, force: true });
    }
  }

  private async evict(): Promise<void> {
    try {
      await this.evictRaw();
      const names = (await fsPromises.readdir(this.cacheDir)).filter(
        (name) => !name.startsWith(TEMP_PREFIX) && name !== RAW_FOLDER,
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
