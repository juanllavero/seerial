import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadServerConfig } from '@/api/v1/servers/infrastructure/services/ServerSettings';
import { executeFfprobe } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import {
  HttpException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import logger from '@/utils/logger';
import type {
  OfflineJob,
  OfflineMediaServicePort,
  OfflineOption,
  OfflineQuality,
} from '../../../application/ports/OfflineMediaServicePort';
import {
  detectEncodingCapabilities,
  getFfmpegExecutable,
  transcodeProfiles,
} from '../transcoding/HardwareAcceleration';
import { parseSource } from '../transcoding/probeSource';
import {
  buildFileArguments,
  estimateSize,
  type FileStreams,
  offlineQualities,
  planOffline,
  trackIndexes,
} from './offlineArguments';

const log = logger.child({ category: 'Video Processing' });

const JOB_FOLDER = 'seerial-offline';
/** A converted file nobody came for is removed */
const JOB_LIFETIME_MS = 48 * 60 * 60_000;
const STDERR_TAIL = 4000;
const PROBE_TIMEOUT_MS = 45000;

interface Job extends OfflineJob {
  userId: string;
  input: string;
  quality: Exclude<OfflineQuality, 'original'>;
  output: string;
  cancel?: () => void;
  finishedAt?: number;
}

async function probe(file: string) {
  const data = await executeFfprobe(file, PROBE_TIMEOUT_MS);
  const source = parseSource(data);
  const streams: FileStreams = {
    audio: source.audio,
    subtitles: data.streams
      .filter((stream) => stream.codec_type === 'subtitle')
      .map((stream) => ({ index: Number(stream.index), codec: String(stream.codec_name) })),
  };
  return { source, streams };
}

function settings() {
  const { config } = loadServerConfig();
  const folder = String(config.tempTranscodeFolder || '').trim() || os.tmpdir();
  const maxProcesses = Number(config.maxTranscodeProcesses ?? 4);
  return {
    folder: path.join(folder, JOB_FOLDER),
    preset: String(config.transcodePreset || 'veryfast'),
    enabled: !(maxProcesses <= 0),
  };
}

/** Converts videos to smaller files for the clients that download them, one at a time. */
export class OfflineMediaService implements OfflineMediaServicePort {
  private readonly jobs = new Map<string, Job>();
  private running = false;
  private cleaned = false;

  async getOptions(file: string): Promise<OfflineOption[]> {
    const { source } = await probe(file);
    const original: OfflineOption = { quality: 'original', size: fs.statSync(file).size };
    if (!settings().enabled) return [original];
    return [
      original,
      ...offlineQualities(source).map((quality) => ({
        quality,
        size: Math.min(estimateSize(source, quality), original.size),
      })),
    ];
  }

  async createJob(userId: string, file: string, quality: OfflineQuality): Promise<OfflineJob> {
    this.expire();
    if (quality === 'original' || !settings().enabled) {
      throw new HttpException(400, 'This video cannot be converted');
    }
    const existing = [...this.jobs.values()].find(
      (job) =>
        job.userId === userId &&
        job.input === file &&
        job.quality === quality &&
        job.status !== 'error',
    );
    if (existing) return this.view(existing);

    const id = randomBytes(24).toString('hex');
    const { folder } = settings();
    this.prepareFolder(folder);
    const job: Job = {
      id,
      userId,
      input: file,
      quality,
      output: path.join(folder, `${id}.mkv`),
      status: 'queued',
      progress: 0,
      size: 0,
      tracks: {},
    };
    this.jobs.set(id, job);
    void this.runQueue();
    return this.view(job);
  }

  getJob(jobId: string, userId: string): OfflineJob {
    const job = this.jobs.get(jobId);
    if (!job || job.userId !== userId) throw new NotFoundException('Job not found');
    return this.view(job);
  }

  deleteJob(jobId: string, userId: string): void {
    const job = this.jobs.get(jobId);
    if (job && job.userId === userId) this.remove(job);
  }

  private view(job: Job): OfflineJob {
    const { id, status, progress, size, tracks } = job;
    return {
      id,
      status,
      progress,
      size,
      tracks,
      file: status === 'ready' ? job.output : undefined,
    };
  }

  private async runQueue(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      let job = this.nextJob();
      while (job) {
        await this.convert(job);
        job = this.nextJob();
      }
    } finally {
      this.running = false;
    }
  }

  private nextJob(): Job | undefined {
    return [...this.jobs.values()].find((job) => job.status === 'queued');
  }

  private async convert(job: Job): Promise<void> {
    job.status = 'processing';
    try {
      const { source, streams } = await probe(job.input);
      const capabilities = await detectEncodingCapabilities();
      const { hevc } = capabilities;
      const plan = planOffline(source, job.quality, hevc && (hevc.tenBit ? '10bit' : '8bit'));
      job.tracks = trackIndexes(streams);

      let failure: unknown;
      // Without the GPU when it cannot take this file
      for (const profile of transcodeProfiles(capabilities, source.video, plan.video?.codec)) {
        if (!this.jobs.has(job.id)) return;
        const args = buildFileArguments({
          input: job.input,
          output: job.output,
          source,
          streams,
          plan,
          profile,
          preset: settings().preset,
          toneMapping: capabilities.toneMapping,
        });
        try {
          await this.run(job, args, source.duration);
          job.size = fs.statSync(job.output).size;
          job.progress = 1;
          job.status = 'ready';
          job.finishedAt = Date.now();
          return;
        } catch (error) {
          failure = error;
          // Failing after a good part is not a matter of the profile
          if (job.progress > 0.05) break;
        }
      }
      throw failure;
    } catch (error) {
      log.warn({ error, file: job.input }, 'Could not convert the video for download');
      job.status = 'error';
      job.finishedAt = Date.now();
      fs.rm(job.output, { force: true }, () => {});
    }
  }

  private run(job: Job, args: string[], duration: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(getFfmpegExecutable(), args, { stdio: ['ignore', 'pipe', 'pipe'] });
      // Playback goes first
      try {
        if (child.pid) os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
      } catch {
        // Already finished
      }
      const kill = () => child.kill('SIGKILL');
      job.cancel = kill;
      process.once('exit', kill);

      let stderr = '';
      child.stderr?.on('data', (data) => {
        stderr = (stderr + data.toString('utf8')).slice(-STDERR_TAIL);
      });
      child.stdout?.on('data', (data) => {
        const times = [...String(data).matchAll(/out_time_us=(\d+)/g)];
        const last = times[times.length - 1];
        if (last && duration) job.progress = Math.min(Number(last[1]) / 1e6 / duration, 0.99);
      });
      const done = (error?: Error) => {
        process.removeListener('exit', kill);
        job.cancel = undefined;
        if (error) reject(error);
        else resolve();
      };
      child.on('error', done);
      child.on('close', (code) =>
        done(code === 0 ? undefined : new Error(`ffmpeg exited with ${code}: ${stderr}`)),
      );
    });
  }

  private remove(job: Job): void {
    this.jobs.delete(job.id);
    job.cancel?.();
    // Windows does not delete files a process still holds
    setTimeout(
      () => fs.rm(job.output, { force: true, maxRetries: 5, retryDelay: 200 }, () => {}),
      500,
    ).unref?.();
  }

  private expire(): void {
    for (const job of [...this.jobs.values()]) {
      if (job.finishedAt && Date.now() - job.finishedAt > JOB_LIFETIME_MS) this.remove(job);
    }
  }

  /** Removes what a previous run of the server left behind. */
  private prepareFolder(folder: string): void {
    fs.mkdirSync(folder, { recursive: true });
    if (this.cleaned) return;
    this.cleaned = true;
    for (const entry of fs.readdirSync(folder)) {
      if (/^[0-9a-f]{48}\.mkv$/.test(entry))
        fs.rm(path.join(folder, entry), { force: true }, () => {});
    }
  }
}
