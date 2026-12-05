import {
  executeFfprobe,
  executeFfprobeRaw,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import { stat } from 'node:fs/promises';
import type { SourceMedia } from '../../../application/services/PlaybackPlan';
import { TRANSCODE_SEGMENT_SECONDS } from './hlsArguments';
import { readMatroskaKeyframes } from './matroskaCues';

/** Sleeping disks need a while to spin up. */
const PROBE_TIMEOUT_MS = 45000;
const KEYFRAME_PROBE_TIMEOUT_MS = 120000;
/** Keeps the ffprobe command line under the limit of Windows. */
const MAX_KEYFRAME_SAMPLES = 2000;

type Stream = Record<string, unknown> & {
  disposition?: Record<string, number>;
  tags?: Record<string, string>;
};

const kbps = (stream: Stream): number =>
  Math.round(Number(stream.bit_rate ?? stream.tags?.BPS ?? stream.tags?.['BPS-eng'] ?? 0) / 1000) ||
  0;

export function parseSource(data: {
  format: Record<string, unknown>;
  streams: Array<Record<string, unknown>>;
}): SourceMedia {
  const streams = data.streams as Stream[];
  const video = streams.find(
    (stream) => stream.codec_type === 'video' && !stream.disposition?.attached_pic,
  );
  if (!video) throw new Error('The file has no video stream');

  const audio = streams
    .filter((stream) => stream.codec_type === 'audio')
    .map((stream) => ({
      index: Number(stream.index),
      codec: String(stream.codec_name),
      channels: Number(stream.channels) || 2,
      bitrate: kbps(stream),
    }));

  const total = Math.round(Number(data.format.bit_rate ?? 0) / 1000) || 0;
  // Without a figure for the video, it is what the audio leaves of the whole file
  const audioTotal = audio.reduce((sum, track) => sum + track.bitrate, 0);

  return {
    duration: Number(data.format.duration) || 0,
    startTime: Number(data.format.start_time) || 0,
    bitrate: total,
    coarseSeek: String(data.format.format_name ?? '').includes('mpegts'),
    video: {
      codec: String(video.codec_name),
      width: Number(video.width),
      height: Number(video.height),
      hdr: ['smpte2084', 'arib-std-b67'].includes(String(video.color_transfer)),
      interlaced: ['tt', 'bb', 'tb', 'bt'].includes(String(video.field_order)),
      bitrate: kbps(video) || Math.max(total - audioTotal, 0),
    },
    audio,
  };
}

export async function probeSource(file: string): Promise<SourceMedia> {
  return parseSource(await executeFfprobe(file, PROBE_TIMEOUT_MS));
}

/**
 * Keyframes about one segment apart, in seconds from the beginning of the file. It seeks to each
 * point and reads one packet: reading every packet of a big file would take minutes.
 */
export async function probeKeyframes(file: string, source: SourceMedia): Promise<number[]> {
  // Each restart of a player opens a new session: never read the same file twice
  const { size, mtimeMs } = await stat(file);
  const key = `${file}|${size}|${mtimeMs}`;
  const cached = keyframeCache.get(key);
  if (cached) return cached;

  const indexed = await readMatroskaKeyframes(file).catch(() => null);
  const keyframes = indexed
    ? indexed.map((time) => time - source.startTime).filter((time) => time > 0)
    : await seekKeyframes(file, source);

  if (keyframeCache.size >= KEYFRAME_CACHE_SIZE) {
    keyframeCache.delete(keyframeCache.keys().next().value as string);
  }
  keyframeCache.set(key, keyframes);
  return keyframes;
}

const KEYFRAME_CACHE_SIZE = 50;
const keyframeCache = new Map<string, number[]>();

/** For files without a readable index. */
async function seekKeyframes(file: string, source: SourceMedia): Promise<number[]> {
  const step = Math.max(TRANSCODE_SEGMENT_SECONDS, source.duration / MAX_KEYFRAME_SAMPLES);
  const intervals: string[] = [];
  for (let time = 0; time < source.duration; time += step) {
    intervals.push(`${(source.startTime + time).toFixed(0)}%+#1`);
  }

  const output = await executeFfprobeRaw(
    [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-read_intervals',
      intervals.join(','),
      '-show_entries',
      'packet=pts_time,flags',
      '-of',
      'csv=p=0',
      file,
    ],
    KEYFRAME_PROBE_TIMEOUT_MS,
  );

  const keyframes = new Set<number>();
  for (const line of output.split(/\r?\n/)) {
    const [pts, flags] = line.split(',');
    const time = Number(pts) - source.startTime;
    if (flags?.startsWith('K') && Number.isFinite(time) && time > 0) keyframes.add(time);
  }
  return [...keyframes].sort((a, b) => a - b);
}
