import { type AudioInfo, getAudioQuality } from '@seerial/domain';
import logger from '@/utils/logger';
import { executeFfprobe, readFfmpegStreamSummary } from './nativeFfmpeg';

// Codecs that can carry Dolby Atmos (E-AC-3 JOC and TrueHD)
const ATMOS_CAPABLE_CODECS = ['eac3', 'truehd'];

/**
 * Returns true when the stream summary printed by ffmpeg (6.1+) reports Dolby Atmos,
 * shown in the codec profile as "Dolby Digital Plus + Dolby Atmos" or "Dolby TrueHD + Dolby Atmos".
 */
export function summaryHasDolbyAtmos(summary: string): boolean {
  return summary.toLowerCase().includes('dolby atmos');
}

async function checkForAtmos(audioPath: string): Promise<boolean> {
  try {
    return summaryHasDolbyAtmos(await readFfmpegStreamSummary(audioPath));
  } catch (err) {
    logger.warn({ err, audioPath }, 'Failed to check Dolby Atmos');
    return false;
  }
}

export async function getAudioInfo(audioPath: string): Promise<AudioInfo | undefined> {
  if (!audioPath || audioPath === '') {
    logger.error({
      message: 'Audio file does not exist or path is empty',
      audioPath,
    });
    return undefined;
  }

  try {
    const data = (await executeFfprobe(audioPath)) as {
      format: { duration?: number; tags?: Record<string, string> };
      streams: Array<{ codec_type?: string; codec_name?: string; sample_rate?: string | number }>;
    };
    const format = data.format;
    const tags = format.tags || {};
    const audioStream = data.streams.find((s) => s.codec_type === 'audio');

    const codec = audioStream?.codec_name || 'unknown';
    const audioQuality = getAudioQuality(codec, Number(audioStream?.sample_rate) || 0);
    const hasDolbyAtmos = ATMOS_CAPABLE_CODECS.includes(codec) && (await checkForAtmos(audioPath));
    const duration = format.duration ? format.duration / 60 : 0;
    const artist = tags.album_artist || tags.artist || tags.ARTIST || '';
    const album = tags.album || tags.ALBUM || '';
    // WebM and MKA are Matroska, which has its own names for the date
    const date =
      tags.date || tags.DATE || tags.TYER || tags.DATE_RELEASED || tags.DATE_RECORDED || '';
    const genres =
      tags.genre?.split(',').map((g: string) => g.trim()) ??
      tags.GENRE?.split(',').map((g: string) => g.trim()) ??
      [];
    const title = tags.title || tags.TITLE || '';
    const discNumber = tags.disc ? Number.parseInt(tags.disc.split('/')[0], 10) : 0;
    const trackNumber = Number.parseInt((tags.track || tags.TRACK || '0').split('/')[0], 10) || 0;
    const composers =
      tags.composer?.split(',').map((c: string) => c.trim()) ??
      tags.COMPOSER?.split(',').map((c: string) => c.trim()) ??
      [];
    const artists =
      tags.artist?.split(',').map((a: string) => a.trim()) ??
      tags.ARTIST?.split(',').map((a: string) => a.trim()) ??
      [];

    return {
      codec,
      duration,
      artist,
      album,
      date,
      genres,
      title,
      discNumber,
      trackNumber,
      composers,
      artists,
      hasDolbyAtmos,
      audioQuality,
    };
  } catch (err) {
    logger.error({ err, message: 'Failed to get media info' });
    return undefined;
  }
}
