import logger from '@/utils/logger';
import { readFfmpegLog } from './nativeFfmpeg';

const MEASURE_TIMEOUT_MS = 120_000;

/**
 * Extracts the integrated loudness (LUFS) from the summary printed by ffmpeg's `ebur128` filter.
 * Returns null when the summary has no usable value (silence reports `-inf`).
 */
export function parseIntegratedLoudness(log: string): number | null {
  const summary = log.slice(log.lastIndexOf('Integrated loudness'));
  const match = /I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/.exec(summary);
  if (!match) return null;

  const value = Number.parseFloat(match[1]);
  return Number.isFinite(value) ? value : null;
}

/**
 * Measures the integrated loudness (EBU R128, LUFS) of an audio file. Multichannel files such as
 * the E-AC-3 bed of a Dolby Atmos track are weighted per channel by the filter itself.
 */
export async function measureIntegratedLoudness(audioPath: string): Promise<number | null> {
  try {
    const log = await readFfmpegLog(
      [
        '-hide_banner',
        '-nostdin',
        '-nostats',
        '-i',
        audioPath,
        '-map',
        '0:a:0',
        '-af',
        'ebur128=framelog=quiet',
        '-f',
        'null',
        '-',
      ],
      MEASURE_TIMEOUT_MS,
    );
    return parseIntegratedLoudness(log);
  } catch (err) {
    logger.warn({ err, audioPath }, 'Failed to measure loudness');
    return null;
  }
}
