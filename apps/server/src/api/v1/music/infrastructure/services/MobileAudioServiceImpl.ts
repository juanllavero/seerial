import crypto from 'node:crypto';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import type { MusicClientProfile } from '@seerial/domain';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  executeFfmpeg,
  executeFfprobe,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { messages } from '@/config/messages';
import logger from '@/utils/logger';
import type {
  MobileAudioServicePort,
  PreparedAudio,
} from '../../application/ports/MobileAudioServicePort';
import {
  type AudioProbe,
  type DeliveryPlan,
  planMobileDelivery,
} from '../../application/services/MobileDeliveryPlan';

const mobileAudioLogger = logger.child({ category: 'MobileAudio' });

const MIME_BY_CONTAINER: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  m4b: 'audio/mp4',
  mov: 'audio/mp4',
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  aac: 'audio/aac',
  wav: 'audio/wav',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
  caf: 'audio/x-caf',
};

function mimeOf(container: string): string {
  return MIME_BY_CONTAINER[container] ?? 'application/octet-stream';
}

/**
 * Prepares library audio for mobile clients (see `planMobileDelivery`). Converted files are
 * cached in `resources/cache/audio-mobile`, so each file is converted once per profile.
 */
export class MobileAudioServiceImpl implements MobileAudioServicePort {
  private readonly inFlight = new Map<string, Promise<void>>();

  private get cacheDir(): string {
    return path.join(fileSystemService.resourcesPath, 'cache', 'audio-mobile');
  }

  async prepare(filePath: string, profile: MusicClientProfile): Promise<PreparedAudio> {
    if (!filePath || !fileSystemService.existsSync(filePath)) {
      throw new NotFoundException(messages.errors.notFound.file);
    }

    const probe = await this.probe(filePath);
    const plan = planMobileDelivery(path.extname(filePath), probe, profile);

    const outputPath =
      plan.mode === 'passthrough' ? filePath : await this.convert(filePath, profile, plan);

    return {
      path: outputPath,
      mode: plan.mode,
      codec: plan.codec,
      container: plan.container,
      channels: plan.channels,
      mimeType: mimeOf(plan.container),
    };
  }

  private async probe(filePath: string): Promise<AudioProbe> {
    try {
      const result = await executeFfprobe(filePath);
      const stream = result.streams.find((entry) => entry.codec_type === 'audio');
      return {
        codec: String(stream?.codec_name ?? 'unknown'),
        channels: Number(stream?.channels ?? 2) || 2,
      };
    } catch (error) {
      mobileAudioLogger.warn({ err: error, filePath }, 'Could not probe audio file');
      return { codec: 'unknown', channels: 2 };
    }
  }

  private async convert(
    filePath: string,
    profile: MusicClientProfile,
    plan: DeliveryPlan,
  ): Promise<string> {
    const stats = fileSystemService.getFileStatsSync(filePath);
    const key = crypto
      .createHash('md5')
      .update(`${filePath}|${stats?.mtimeMs ?? 0}|${profile}|${plan.codecArgs.join(' ')}`)
      .digest('hex');
    const output = path.join(this.cacheDir, `${key}.${plan.container}`);

    if (!fileSystemService.existsSync(output)) {
      let job = this.inFlight.get(output);
      if (!job) {
        job = this.runConversion(filePath, output, plan).finally(() =>
          this.inFlight.delete(output),
        );
        this.inFlight.set(output, job);
      }
      await job;
    }

    return output;
  }

  private async runConversion(input: string, output: string, plan: DeliveryPlan): Promise<void> {
    fileSystemService.createFolder(this.cacheDir);
    // Written next to the final file and renamed when complete, so a stream never sees half a file
    const temporary = `${output}.part`;
    const formatArgs =
      plan.container === 'm4a' ? ['-f', 'mp4', '-movflags', '+faststart'] : ['-f', plan.container];

    try {
      await executeFfmpeg([
        '-y',
        '-i',
        input,
        '-map',
        '0:a:0',
        '-vn',
        ...plan.codecArgs,
        ...formatArgs,
        temporary,
      ]);
      await fsPromises.rename(temporary, output);
    } catch (error) {
      await fsPromises.rm(temporary, { force: true }).catch(() => {});
      mobileAudioLogger.error({ err: error, input }, 'Could not convert audio for mobile');
      throw new Error(messages.errors.server.internal);
    }
  }
}
