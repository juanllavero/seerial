import type { OfflineQuality } from '../../../application/ports/OfflineMediaServicePort';
import {
  planBitrate,
  planPlayback,
  type SourceMedia,
} from '../../../application/services/PlaybackPlan';
import type { TranscodeProfile } from '../transcoding/HardwareAcceleration';
import { decodeArgs, videoArgs } from '../transcoding/hlsArguments';

/** Biggest bitrate (kbps) and height of each converted quality */
export const OFFLINE_PRESETS = {
  '2160p': { maxBitrate: 30000, maxHeight: 2160 },
  '1080p': { maxBitrate: 10000, maxHeight: 1080 },
  '720p': { maxBitrate: 4000, maxHeight: 720 },
} as const;

/** Re-encoded when converting: they are most of the size left once the video is compressed */
const BIG_AUDIO_CODECS = /^(truehd|mlp|dts|flac|alac|pcm_.*)$/;

export interface FileStreams {
  audio: Array<{ index: number; codec: string; channels: number; bitrate: number }>;
  subtitles: Array<{ index: number; codec: string }>;
}

const audioBitrate = (channels: number) => (channels > 2 ? 640 : 192);

export function planOffline(
  source: SourceMedia,
  quality: Exclude<OfflineQuality, 'original'>,
  hevcEncoder?: '8bit' | '10bit',
) {
  return planPlayback(source, {
    ...OFFLINE_PRESETS[quality],
    hevcEncoder,
    minimumMode: 'transcode',
  });
}

/** Bytes of a converted file with all its audio tracks. */
export function estimateSize(
  source: SourceMedia,
  quality: Exclude<OfflineQuality, 'original'>,
): number {
  const plan = planOffline(source, quality, '10bit');
  const video = plan.video?.bitrate ?? planBitrate(source, plan);
  const audio = source.audio.reduce(
    (sum, track) =>
      sum +
      (BIG_AUDIO_CODECS.test(track.codec)
        ? audioBitrate(track.channels)
        : track.bitrate || audioBitrate(track.channels)),
    0,
  );
  return Math.round(((video + audio) * 1000 * source.duration) / 8);
}

/** Only the qualities that are smaller than the original. */
export function offlineQualities(source: SourceMedia): Array<Exclude<OfflineQuality, 'original'>> {
  return (['2160p', '1080p', '720p'] as const).filter((quality) => {
    const { maxHeight, maxBitrate } = OFFLINE_PRESETS[quality];
    // Same tiers as the player: by width too, for ultrawide films
    const fits = quality === '720p' || source.video.width > ((maxHeight * 16) / 9) * 0.75;
    return fits && (!source.bitrate || source.bitrate > maxBitrate * 1.1);
  });
}

/** Position of every audio and subtitle track of the original in the converted file. */
export function trackIndexes(streams: FileStreams): Record<string, number> {
  const ordered = [...streams.audio, ...streams.subtitles];
  // The video goes first
  return Object.fromEntries(ordered.map((track, position) => [String(track.index), position + 1]));
}

export function buildFileArguments(options: {
  input: string;
  output: string;
  source: SourceMedia;
  streams: FileStreams;
  plan: ReturnType<typeof planOffline>;
  profile: TranscodeProfile;
  preset: string;
  toneMapping: boolean;
}): string[] {
  const { input, output, source, streams, plan, profile, preset, toneMapping } = options;

  return [
    '-nostdin',
    '-hide_banner',
    '-loglevel',
    'error',
    '-progress',
    'pipe:1',
    '-y',
    ...decodeArgs(profile),
    '-i',
    input,
    '-map',
    '0:v:0',
    ...streams.audio.flatMap((track) => ['-map', `0:${track.index}`]),
    ...streams.subtitles.flatMap((track) => ['-map', `0:${track.index}`]),
    // Fonts of the styled subtitles
    '-map',
    '0:t?',
    '-c',
    'copy',
    ...videoArgs({ source, plan, profile, preset, toneMapping }),
    ...streams.audio.flatMap((track, i) =>
      BIG_AUDIO_CODECS.test(track.codec)
        ? [
            `-c:a:${i}`,
            'eac3',
            `-ac:a:${i}`,
            String(Math.min(track.channels, 6)),
            `-b:a:${i}`,
            `${audioBitrate(track.channels)}k`,
          ]
        : [],
    ),
    // MP4 subtitles do not fit in Matroska
    ...streams.subtitles.flatMap((track, i) =>
      track.codec === 'mov_text' ? [`-c:s:${i}`, 'srt'] : [],
    ),
    '-max_muxing_queue_size',
    '1024',
    '-f',
    'matroska',
    output,
  ];
}
