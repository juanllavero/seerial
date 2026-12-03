import { isLosslessCodec, type MusicClientProfile, type MusicStreamMode } from '@seerial/domain';

export interface AudioProbe {
  /** ffprobe `codec_name` */
  codec: string;
  channels: number;
}

export interface DeliveryPlan {
  mode: MusicStreamMode;
  /** Output container (the original one for passthrough) */
  container: string;
  codec: string;
  channels: number;
  /** ffmpeg codec arguments, only for remux / transcode */
  codecArgs: string[];
}

/** Codecs AVPlayer decodes inside an MP4/M4A container (E-AC-3 includes Dolby Atmos JOC). */
const MP4_PASSTHROUGH_CODECS = new Set(['aac', 'alac', 'eac3', 'ac3', 'mp3', 'flac']);
const MP4_CONTAINERS = new Set(['.m4a', '.mp4', '.m4b', '.mov']);

/** Containers AVPlayer plays as they are, with the codecs they usually carry */
const PLAIN_PASSTHROUGH: Record<string, string[]> = {
  '.mp3': ['mp3'],
  '.flac': ['flac'],
  '.aac': ['aac'],
  '.wav': ['pcm_s16le', 'pcm_s24le', 'pcm_s32le', 'pcm_f32le', 'pcm_u8'],
  '.aif': ['pcm_s16be', 'pcm_s24be', 'pcm_s32be'],
  '.aiff': ['pcm_s16be', 'pcm_s24be', 'pcm_s32be'],
  '.caf': ['aac', 'alac', 'pcm_s16le', 'pcm_s24le', 'pcm_f32le'],
};

/** Codecs that only need a new container (copied, not converted) */
const REMUX_TO_M4A = new Set(['aac', 'alac', 'eac3', 'ac3']);

const MAX_CHANNELS = 8;

function canPassthrough(extension: string, codec: string, profile: MusicClientProfile): boolean {
  if (MP4_CONTAINERS.has(extension)) return MP4_PASSTHROUGH_CODECS.has(codec);
  if (profile === 'android' && ['.ogg', '.opus', '.webm'].includes(extension)) {
    return ['opus', 'vorbis'].includes(codec);
  }
  return PLAIN_PASSTHROUGH[extension]?.includes(codec) ?? false;
}

/**
 * Decides how a library audio file reaches a mobile client:
 * - passthrough when the device decodes it as it is. This is what keeps Dolby Atmos (E-AC-3 JOC
 *   in M4A/MP4) working on iOS with spatial audio and head tracking.
 * - remux when only the container is the problem (E-AC-3 in .mka, FLAC in .mkv...).
 * - transcode otherwise: ALAC for lossless sources, AAC for lossy ones. Multichannel sources
 *   (TrueHD, DTS, 5.1 Opus...) keep their channels as multichannel AAC, which iOS still
 *   spatializes, although Atmos objects are lost.
 */
export function planMobileDelivery(
  extension: string,
  probe: AudioProbe,
  profile: MusicClientProfile,
): DeliveryPlan {
  const ext = extension.toLowerCase();
  const channels = Math.max(1, probe.channels || 2);

  if (canPassthrough(ext, probe.codec, profile)) {
    return {
      mode: 'passthrough',
      container: ext.replace('.', ''),
      codec: probe.codec,
      channels,
      codecArgs: [],
    };
  }

  if (REMUX_TO_M4A.has(probe.codec)) {
    return {
      mode: 'remux',
      container: 'm4a',
      codec: probe.codec,
      channels,
      codecArgs: ['-c:a', 'copy'],
    };
  }

  if (probe.codec === 'flac') {
    return {
      mode: 'remux',
      container: 'flac',
      codec: 'flac',
      channels,
      codecArgs: ['-c:a', 'copy'],
    };
  }

  if (probe.codec === 'truehd' || (channels > 2 && !isLosslessCodec(probe.codec))) {
    const outputChannels = Math.min(channels, MAX_CHANNELS);
    return {
      mode: 'transcode',
      container: 'm4a',
      codec: 'aac',
      channels: outputChannels,
      codecArgs: ['-c:a', 'aac', '-b:a', `${outputChannels * 128}k`, '-ac', String(outputChannels)],
    };
  }

  if (isLosslessCodec(probe.codec)) {
    return {
      mode: 'transcode',
      container: 'm4a',
      codec: 'alac',
      channels,
      codecArgs: ['-c:a', 'alac'],
    };
  }

  return {
    mode: 'transcode',
    container: 'm4a',
    codec: 'aac',
    channels: 2,
    codecArgs: ['-c:a', 'aac', '-b:a', '256k', '-ac', '2'],
  };
}
