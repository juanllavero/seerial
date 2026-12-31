import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { parseIntegratedLoudness } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/loudness';
import {
  executeFfmpeg,
  executeFfprobe,
  readFfmpegLog,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import logger from '@/utils/logger';

/**
 * Background videos are played by a web view, with whatever file the user chose. Three things are
 * solved here, without touching that file: what the web view cannot play (.m2ts, .mkv, AV1...) is
 * turned into a copy, black side bars written into the picture (a 4:3 video saved as 16:9) are
 * reported so the player leaves them out, and so is the gain that makes them all sound as loud.
 */

const backgroundVideoLogger = logger.child({ category: 'Background Video' });

const WEB_CONTAINERS = ['.mp4', '.m4v', '.mov', '.webm'];
/** Video codecs that can be copied as they are into the MP4 copy */
const COPYABLE_CODECS = ['h264', 'hevc', 'vp9'];
/**
 * Codecs that web views decode only sometimes, even in a web container: AV1 needs an optional
 * extension on Windows and recent hardware on macOS. They are converted to H.264.
 */
const CONVERTED_CODECS = ['av1'];
/** Height of a converted copy at most: more is of no use for a background, and slow to encode */
const MAX_CONVERTED_HEIGHT = 1080;
/**
 * Loudness every background video is brought to, close to that of the theme songs: the sound of
 * clips goes from -15 to -28 LUFS, and that of songs is usually between -7 and -18.
 */
const TARGET_LUFS = -14;
/**
 * dB the gain may take the highest peak above full scale. The player always turns background sound
 * down by more than this (its highest level is 90 of 100, -2.7 dB), so it is never clipped.
 */
const PEAK_MARGIN_DB = 2.5;
const MAX_GAIN_DB = 20;
const ANALYSIS_TIMEOUT_MS = 30000;
/** Raise it when what is measured or how changes: what was saved is then measured again */
const ANALYSIS_VERSION = 1;

export interface BackgroundVideo {
  path: string;
  /** Width / height of the picture between the side bars, only when it has them */
  aspect?: number;
  /** dB that bring its sound to the common loudness. Without it, it could not be measured */
  gainDb?: number;
}

interface VideoStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  sample_aspect_ratio?: string;
}

/** What is saved of a file that has been analysed */
interface SavedAnalysis {
  analysis: number;
  /** It is played from a converted copy */
  isCopy: boolean;
  aspect?: number;
  gainDb?: number;
}

const prepared = new Map<string, Promise<BackgroundVideo>>();

const sha1 = (value: string) => createHash('sha1').update(value).digest('hex').slice(0, 16);

/** Shape of the picture from the last `crop=w:h:x:y` of cropdetect, which covers every frame read */
export function pillarboxAspect(
  log: string,
  width: number,
  height: number,
  sampleAspect = 1,
): number | undefined {
  const crop = [...log.matchAll(/crop=(\d+):\d+:(\d+):\d+/g)].pop();
  if (!crop || !width || !height) return undefined;

  const [contentWidth, left] = [Number(crop[1]), Number(crop[2])];
  const right = width - contentWidth - left;
  // Bars are on both sides and alike: a dark side of the picture is not one
  if (left < width * 0.02 || Math.abs(left - right) > width * 0.01) return undefined;

  return (contentWidth * sampleAspect) / height;
}

/** Gain for the summary of ebur128 (with its true peak), without letting the peaks clip */
export function backgroundGainDb(log: string): number | undefined {
  const lufs = parseIntegratedLoudness(log);
  // -70 is what the filter reports for silence
  if (lufs === null || lufs <= -70) return undefined;

  const gain = Math.min(TARGET_LUFS - lufs, MAX_GAIN_DB);
  const peak = /Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/.exec(log.slice(log.lastIndexOf('True peak')));
  return peak ? Math.min(gain, PEAK_MARGIN_DB - Number(peak[1])) : gain;
}

/** `null` when it could not be measured, to try again another time */
async function measureGainDb(file: string): Promise<number | undefined | null> {
  try {
    const log = await readFfmpegLog(
      [
        '-hide_banner',
        '-nostdin',
        '-nostats',
        '-vn',
        '-i',
        file,
        '-map',
        '0:a:0',
        '-af',
        'ebur128=peak=true:framelog=quiet',
        '-f',
        'null',
        '-',
      ],
      ANALYSIS_TIMEOUT_MS,
    );
    return backgroundGainDb(log);
  } catch (error) {
    backgroundVideoLogger.warn(error, `Could not measure the loudness of ${file}`);
    return null;
  }
}

/** Where the copy and the analysis of a version of a file go */
function getCachePaths(file: string, version: string) {
  const folder = fileSystemService.getExternalPath('resources/cache/background-videos');
  const source = sha1(file.toLowerCase());
  const base = path.join(folder, `${source}-${version}`);
  return {
    folder,
    source,
    copy: `${base}.mp4`,
    temporary: `${base}.tmp.mp4`,
    saved: `${base}.json`,
  };
}

/** The result of a previous run, also of before the server started */
function readSaved(file: string, version: string): BackgroundVideo | undefined {
  const { copy, saved } = getCachePaths(file, version);
  try {
    const data = JSON.parse(fs.readFileSync(saved, 'utf8')) as SavedAnalysis;
    const playable = data.isCopy ? copy : file;
    if (data.analysis !== ANALYSIS_VERSION || !fs.existsSync(playable)) return undefined;
    return { path: playable, aspect: data.aspect, gainDb: data.gainDb };
  } catch {
    // Not analysed yet, or what was written is of no use
    return undefined;
  }
}

function save(file: string, version: string, { path: playable, aspect, gainDb }: BackgroundVideo) {
  const { folder, saved } = getCachePaths(file, version);
  const data: SavedAnalysis = {
    analysis: ANALYSIS_VERSION,
    isCopy: playable !== file,
    aspect,
    gainDb,
  };
  try {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(saved, JSON.stringify(data));
  } catch (error) {
    backgroundVideoLogger.warn(error, `Could not save the analysis of ${file}`);
  }
}

async function repackage(file: string, stream: VideoStream, version: string): Promise<string> {
  const { folder, source, copy: destination, temporary } = getCachePaths(file, version);
  if (fs.existsSync(destination)) return destination;

  fs.mkdirSync(folder, { recursive: true });
  // Copies of a previous version of the same file are of no use anymore
  for (const entry of fs.readdirSync(folder)) {
    if (entry.startsWith(`${source}-`)) fs.rmSync(path.join(folder, entry), { force: true });
  }

  const videoArgs = COPYABLE_CODECS.includes(stream.codec_name ?? '')
    ? ['-c:v', 'copy', ...(stream.codec_name === 'hevc' ? ['-tag:v', 'hvc1'] : [])]
    : [
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '20',
        '-pix_fmt',
        'yuv420p',
        '-vf',
        `scale=-2:'min(ih,${MAX_CONVERTED_HEIGHT})'`,
      ];

  await executeFfmpeg([
    '-y',
    '-i',
    file,
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    ...videoArgs,
    '-c:a',
    'aac',
    '-ac',
    '2',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    temporary,
  ]);
  fs.renameSync(temporary, destination);

  return destination;
}

async function prepare(file: string, version: string): Promise<BackgroundVideo> {
  const saved = readSaved(file, version);
  if (saved) return saved;

  const probe = await executeFfprobe(file);
  const stream = (probe.streams as VideoStream[]).find((s) => s.codec_type === 'video');
  if (!stream) return { path: file };

  const playable =
    WEB_CONTAINERS.includes(path.extname(file).toLowerCase()) &&
    !CONVERTED_CODECS.includes(stream.codec_name ?? '')
      ? file
      : await repackage(file, stream, version);

  const hasAudio = (probe.streams as VideoStream[]).some((s) => s.codec_type === 'audio');
  const gainMeasurement = hasAudio ? measureGainDb(playable) : undefined;

  // Keyframes are enough to find the bars, and take a fraction of the time
  const log = await readFfmpegLog(
    [
      '-hide_banner',
      '-nostdin',
      '-skip_frame',
      'nokey',
      '-i',
      playable,
      '-an',
      '-vf',
      // A fraction: an absolute limit misses the black of 10 bit videos
      'cropdetect=limit=0.1:round=2',
      '-f',
      'null',
      '-',
    ],
    ANALYSIS_TIMEOUT_MS,
  );

  const [numerator, denominator] = (stream.sample_aspect_ratio ?? '').split(':').map(Number);
  const aspect = pillarboxAspect(
    log,
    stream.width ?? 0,
    stream.height ?? 0,
    numerator && denominator ? numerator / denominator : 1,
  );

  const gainDb = await gainMeasurement;
  const result = { path: playable, aspect, gainDb: gainDb ?? undefined };
  if (gainDb !== null) save(file, version, result);
  return result;
}

/** What has to be streamed for a background video. The file itself when it cannot be analysed */
export async function prepareBackgroundVideo(file: string): Promise<BackgroundVideo> {
  let version: string;
  try {
    const { size, mtimeMs } = fs.statSync(file);
    version = sha1(`${size}-${mtimeMs}`);
  } catch {
    return { path: file };
  }

  const key = `${file}|${version}`;
  let result = prepared.get(key);
  // The copy may have been deleted since
  if (result && !fs.existsSync((await result).path)) result = undefined;

  if (!result) {
    result = prepare(file, version).catch((error) => {
      backgroundVideoLogger.error(error, `Could not prepare ${file}`);
      prepared.delete(key);
      return { path: file };
    });
    prepared.set(key, result);
  }

  return result;
}
