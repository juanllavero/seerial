import { spawn } from 'node:child_process';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { downloaderService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { whenYtDlpInPlace } from '@/api/v1/shared/infrastructure/adapters/downloader/DownloaderServiceImpl';
import { resolveFfmpegPath } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import logger from '@/utils/logger';
import type {
  DownloadStart,
  ExternalAudioSourcePort,
} from '../../../application/ports/ExternalAudioSourcePort';
import type { SourceCandidate } from '../../../application/services/SourceMatching';

const ytLogger = logger.child({ category: 'CatalogAudio' });

const SEARCH_TIMEOUT_MS = 45_000;
const DOWNLOAD_TIMEOUT_MS = 4 * 60_000;
const MAX_QUERY_LENGTH = 200;
const VIDEO_ID = /^[\w-]{6,20}$/;

/**
 * Same yt-dlp setup as `DownloaderServiceImpl`: the JavaScript runtime YouTube needs is the one
 * running this server (node, or Electron acting as node).
 */
const JS_RUNTIME_ARGS = ['--js-runtimes', `node:${process.execPath}`];
const YT_DLP_ENV: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
const { resolvedPath: ffmpegLocation } = resolveFfmpegPath();

/** AAC in M4A first (iOS plays it untouched); any audio otherwise */
const AUDIO_FORMAT = '140/bestaudio[ext=m4a]/bestaudio';
const START_MARK = 'SEERIAL_START';

async function run(
  args: string[],
  timeoutMs: number,
  onLine?: (line: string) => void,
): Promise<string> {
  // yt-dlp may still be downloading or updating (see DownloaderServiceImpl)
  await whenYtDlpInPlace();

  return new Promise((resolve, reject) => {
    const child = spawn(downloaderService.getYtDlpPath(), args, {
      shell: false,
      windowsHide: true,
      env: YT_DLP_ENV,
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('yt-dlp timed out'));
    }, timeoutMs);
    timer.unref?.();

    child.stdout.on('data', (data: Buffer) => {
      stdout += data.toString();
      if (onLine) {
        const lines = stdout.split('\n');
        stdout = lines.pop() ?? '';
        lines.forEach(onLine);
      }
    });
    child.stderr.on('data', (data: Buffer) => {
      stderr += data.toString();
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else
        reject(
          new Error(`yt-dlp exited with code ${code ?? 'unknown'}: ${stderr.trim().slice(-500)}`),
        );
    });
  });
}

function commonArgs(): string[] {
  const args = [...JS_RUNTIME_ARGS];
  if (ffmpegLocation) args.push('--ffmpeg-location', ffmpegLocation);
  return args;
}

/** YouTube search and audio download through the yt-dlp binary the server already manages */
export class YtDlpAudioSourceAdapter implements ExternalAudioSourcePort {
  async search(query: string, count: number): Promise<SourceCandidate[]> {
    const safeQuery = query.replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH);
    if (!safeQuery) return [];

    const stdout = await run(
      [
        `ytsearch${Math.max(1, Math.min(count, 15))}:${safeQuery}`,
        '--dump-json',
        '--flat-playlist',
        '--skip-download',
        '--no-playlist',
        '--quiet',
        '--no-warnings',
        '--ignore-errors',
        ...commonArgs(),
      ],
      SEARCH_TIMEOUT_MS,
    ).catch((error: unknown) => {
      ytLogger.warn(
        { err: error instanceof Error ? error.message : error, query: safeQuery },
        'yt-dlp search failed',
      );
      return '';
    });

    const candidates: SourceCandidate[] = [];
    for (const line of stdout.split('\n')) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line) as Record<string, unknown>;
        const videoId = String(entry.id ?? '');
        if (!VIDEO_ID.test(videoId)) continue;
        candidates.push({
          videoId,
          title: String(entry.title ?? ''),
          channel: String(entry.channel ?? entry.uploader ?? ''),
          duration: Number(entry.duration) || 0,
          views: Number(entry.view_count) || 0,
          verified: entry.channel_is_verified === true,
        });
      } catch {
        // yt-dlp prints one JSON document per line; skip anything else
      }
    }
    return candidates;
  }

  async download(
    videoId: string,
    folder: string,
    onStart?: (info: DownloadStart) => void,
  ): Promise<string> {
    if (!VIDEO_ID.test(videoId)) throw new Error('Invalid video id');
    await fsPromises.mkdir(folder, { recursive: true });

    await run(
      [
        '-f',
        AUDIO_FORMAT,
        '-o',
        path.join(folder, `${videoId}.%(ext)s`),
        '--no-playlist',
        '--no-part',
        // The file must keep the bytes that were already streamed (the server fixes the header)
        '--fixup',
        'never',
        '--no-simulate',
        '--print',
        `before_dl:${START_MARK} %(format_id)s %(ext)s %(filesize)s`,
        '--no-progress',
        '--quiet',
        '--no-warnings',
        ...commonArgs(),
        `https://www.youtube.com/watch?v=${videoId}`,
      ],
      DOWNLOAD_TIMEOUT_MS,
      (line) => {
        const [mark, formatId, ext, size] = line.trim().split(' ');
        if (mark !== START_MARK) return;
        onStart?.({
          path: path.join(folder, `${videoId}.${ext}`),
          totalBytes: Number(size) > 0 ? Number(size) : null,
          streamable: formatId === '140',
        });
      },
    );

    const files = await fsPromises.readdir(folder);
    const file = files.find((name) => name.startsWith(`${videoId}.`) && !name.endsWith('.part'));
    if (!file) throw new Error('yt-dlp finished without an audio file');
    return path.join(folder, file);
  }
}
