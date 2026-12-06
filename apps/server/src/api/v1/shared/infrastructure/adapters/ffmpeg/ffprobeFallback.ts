import { randomUUID } from 'node:crypto';
import { rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import logger from '@/utils/logger';
import { executeFfmpeg, readFfmpegLog } from './nativeFfmpeg';

/**
 * ffprobe opens a decoder for every stream of the file and gives up with an exit code 1 when one
 * of them cannot be opened (e.g. the `dvdsub` tracks DVDFab writes without a picture size), where
 * ffmpeg just warns. For those files the video and audio tracks are copied into a tiny temporary
 * file that ffprobe can read, and the rest (subtitles, duration, size) is taken from what ffmpeg
 * prints about the original.
 */

export interface LoggedStream {
  index: number;
  type: 'Video' | 'Audio' | 'Subtitle' | 'Attachment' | 'Data';
  /** First word after the type: `hevc`, `dts`, `hdmv_pgs_subtitle`... */
  codec: string;
  language?: string;
  title?: string;
  isDefault: boolean;
  isForced: boolean;
  /** Cover art stored as a video stream */
  isAttachedPicture: boolean;
}

export interface LoggedFile {
  streams: LoggedStream[];
  /** Seconds */
  duration?: number;
  /** Bits per second */
  bitRate?: number;
}

const STREAM_LINE =
  /^\s*Stream #\d+:(\d+)(?:\[[^\]]*\])?(?:\(([^)]*)\))?(?:\[[^\]]*\])?: (Video|Audio|Subtitle|Attachment|Data): ?(.*)$/;
const DURATION_LINE = /^\s*Duration: (\d+):(\d+):(\d+(?:\.\d+)?).*?(?:bitrate: (\d+) kb\/s)?\s*$/;

/** Reads the streams, duration and bit rate out of the text `ffmpeg -i <file>` prints. */
export function parseFfmpegLog(log: string): LoggedFile {
  const file: LoggedFile = { streams: [] };
  let current: LoggedStream | undefined;
  let inMetadata = false;

  for (const line of log.split(/\r?\n/)) {
    const duration = DURATION_LINE.exec(line);
    if (duration && file.duration === undefined) {
      file.duration = Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3]);
      if (duration[4]) file.bitRate = Number(duration[4]) * 1000;
      continue;
    }

    const stream = STREAM_LINE.exec(line);
    if (stream) {
      const rest = stream[4];
      current = {
        index: Number(stream[1]),
        type: stream[3] as LoggedStream['type'],
        codec: rest.split(/[\s,(]/)[0] ?? '',
        language: stream[2] && stream[2] !== 'und' ? stream[2] : undefined,
        isDefault: /\(default\)/.test(rest),
        isForced: /\(forced\)/.test(rest),
        isAttachedPicture: /\(attached pic\)/.test(rest),
      };
      file.streams.push(current);
      inMetadata = false;
      continue;
    }

    if (!current) continue;
    const trimmed = line.trim();
    if (trimmed === 'Metadata:') {
      inMetadata = true;
    } else if (trimmed === 'Side data:' || /^Stream mapping:|^Chapters:/.test(trimmed)) {
      inMetadata = false;
    } else if (inMetadata) {
      const entry = /^(\S[^:]*?)\s*:\s?(.*)$/.exec(trimmed);
      if (entry?.[1].toLowerCase() === 'title') current.title = entry[2];
    }
  }

  return file;
}

interface ProbeResult {
  format: Record<string, unknown>;
  streams: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface ProbeProxy {
  /** File ffprobe can read */
  path: string;
  /** Streams of the original file that went into it, in order */
  copied: LoggedStream[];
  original: LoggedFile;
  originalSize: number;
  dispose: () => Promise<void>;
}

/** Copies the video and audio of the file into a temporary file, leaving the problem streams out */
export async function createProbeProxy(filePath: string): Promise<ProbeProxy> {
  const original = parseFfmpegLog(await readFfmpegLog(['-hide_banner', '-nostdin', '-i', filePath], 20000));
  const copied = original.streams.filter(
    // A cover makes ffmpeg wait for more frames of it, and it is not a track anyway
    (s) => (s.type === 'Video' && !s.isAttachedPicture) || s.type === 'Audio',
  );
  if (copied.length === 0) throw new Error('ffmpeg found no video or audio streams');

  const proxyPath = path.join(os.tmpdir(), `seerial-probe-${randomUUID()}.mkv`);
  const dispose = () => rm(proxyPath, { force: true });

  try {
    // One packet per stream is enough to describe them; chapters are kept (a time limit would cut them)
    await executeFfmpeg([
      '-hide_banner',
      '-nostdin',
      '-v',
      'error',
      '-i',
      filePath,
      ...copied.flatMap((s) => ['-map', `0:${s.index}`]),
      '-c',
      'copy',
      '-frames:v',
      '1',
      '-frames:a',
      '1',
      '-f',
      'matroska',
      '-y',
      proxyPath,
    ]);
    const { size } = await stat(filePath);
    return { path: proxyPath, copied, original, originalSize: size, dispose };
  } catch (err) {
    await dispose();
    throw err;
  }
}

function subtitleStream(stream: LoggedStream): Record<string, unknown> {
  return {
    index: stream.index,
    codec_name: stream.codec,
    codec_type: 'subtitle',
    tags: {
      ...(stream.language ? { language: stream.language } : {}),
      ...(stream.title ? { title: stream.title } : {}),
    },
    disposition: { default: stream.isDefault ? 1 : 0, forced: stream.isForced ? 1 : 0 },
  };
}

/** Rebuilds what ffprobe would have said about the original from the probe of its proxy */
export function mergeProxyProbe(
  proxyProbe: ProbeResult,
  copied: LoggedStream[],
  original: LoggedFile,
  originalSize: number,
): ProbeResult {
  const probed = proxyProbe.streams.map((stream, position) => ({
    ...stream,
    index: copied[position]?.index ?? stream.index,
  }));

  const subtitles = original.streams.filter((s) => s.type === 'Subtitle').map(subtitleStream);
  const streams = [...probed, ...subtitles].sort((a, b) => Number(a.index) - Number(b.index));

  return {
    ...proxyProbe,
    streams,
    format: {
      ...proxyProbe.format,
      size: originalSize,
      ...(original.duration !== undefined ? { duration: original.duration } : {}),
      ...(original.bitRate !== undefined ? { bit_rate: original.bitRate } : {}),
    },
  };
}

/** ffprobe of a file ffprobe cannot open as it is: see the note at the top of the file */
export async function probeThroughProxy(
  filePath: string,
  run: (proxyPath: string) => Promise<ProbeResult>,
): Promise<ProbeResult> {
  const proxy = await createProbeProxy(filePath);
  try {
    const probed = await run(proxy.path);
    logger.warn({ filePath }, 'ffprobe could not open the file as it is: probed a copy of its video and audio');
    return mergeProxyProbe(probed, proxy.copied, proxy.original, proxy.originalSize);
  } finally {
    await proxy.dispose();
  }
}

/** Runs something that reads the video and audio of a file (chapters...) on a copy of them */
export async function withProbeProxy<T>(
  filePath: string,
  run: (proxyPath: string) => Promise<T>,
): Promise<T> {
  const proxy = await createProbeProxy(filePath);
  try {
    return await run(proxy.path);
  } finally {
    await proxy.dispose();
  }
}
