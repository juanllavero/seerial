import path from 'node:path';
import type { PlaybackPlan, SourceMedia } from '../../../application/services/PlaybackPlan';
import { type TranscodeProfile, VAAPI_DEVICE } from './HardwareAcceleration';

export const TRANSCODE_SEGMENT_SECONDS = 6;
export const SEGMENT_LIST_FILE = 'list.csv';

/**
 * Copy mode seeks to the keyframe before the requested time, measured with the decoding timestamps:
 * a little after the wanted keyframe lands exactly on it.
 */
const COPY_SEEK_MARGIN = 0.2;
/** With coarse seeking: read from this much earlier and drop what comes before the segment */
const COARSE_SEEK_MARGIN = 15;
/** In copy mode, drops everything before the keyframe but never the keyframe itself */
const COARSE_COPY_MARGIN = 0.05;

export interface HlsRun {
  input: string;
  outputDir: string;
  source: SourceMedia;
  plan: PlaybackPlan;
  /** Start time of every segment, in seconds from the beginning of the file */
  boundaries: number[];
  startSegment: number;
  profile?: TranscodeProfile;
  preset: string;
  /** Seconds encoded ahead of real time before slowing down. 0: as fast as possible. */
  bufferSeconds: number;
  toneMapping: boolean;
}

export function fixedBoundaries(duration: number, length = TRANSCODE_SEGMENT_SECONDS): number[] {
  const boundaries = [0];
  // A last segment of a few frames could end up empty
  for (let time = length; time < duration - 0.5; time += length) boundaries.push(time);
  return boundaries;
}

/** Segments of a remux can only start at keyframes of the file. */
export function keyframeBoundaries(
  keyframes: number[],
  duration: number,
  length = TRANSCODE_SEGMENT_SECONDS,
): number[] {
  const boundaries = [0];
  for (const time of [...keyframes].sort((a, b) => a - b)) {
    if (time - boundaries[boundaries.length - 1] >= length - 0.5 && time < duration - 0.5) {
      boundaries.push(time);
    }
  }
  return boundaries;
}

export function buildPlaylist(boundaries: number[], duration: number): string {
  const lengths = boundaries.map((start, i) =>
    Math.max((boundaries[i + 1] ?? duration) - start, 0.1),
  );
  const segments = lengths.map((length, i) => `#EXTINF:${length.toFixed(3)},\n${i}.ts`);
  return [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    `#EXT-X-TARGETDURATION:${Math.ceil(Math.max(...lengths))}`,
    '#EXT-X-MEDIA-SEQUENCE:0',
    '#EXT-X-PLAYLIST-TYPE:VOD',
    ...segments,
    '#EXT-X-ENDLIST',
    '',
  ].join('\n');
}

const NVENC_PRESETS: Record<string, string> = {
  ultrafast: 'p1',
  superfast: 'p2',
  veryfast: 'p3',
  faster: 'p4',
  fast: 'p4',
  medium: 'p5',
  slow: 'p6',
};

function presetArgs(profile: TranscodeProfile, preset: string): string[] {
  // Anything slower than "slow" (offered by older versions) cannot encode in real time
  let x264Preset = preset in NVENC_PRESETS ? preset : 'veryfast';
  if (['slower', 'veryslow', 'placebo'].includes(preset)) x264Preset = 'slow';
  const fast = ['ultrafast', 'superfast', 'veryfast'].includes(x264Preset);
  // Same options for the H.264 and HEVC encoders of each vendor
  switch (profile.encoder.replace('hevc_', 'h264_')) {
    case 'h264_nvenc':
      return ['-preset', NVENC_PRESETS[x264Preset], '-forced-idr', '1'];
    case 'h264_qsv':
      // QSV has no presets faster than veryfast
      return [
        '-preset',
        ['ultrafast', 'superfast'].includes(x264Preset) ? 'veryfast' : x264Preset,
        '-forced_idr',
        '1',
      ];
    case 'h264_amf':
      return ['-quality', fast ? 'speed' : x264Preset === 'slow' ? 'quality' : 'balanced'];
    case 'h264_videotoolbox':
      return fast ? ['-realtime', '1'] : [];
    case 'h264_vaapi':
      return [];
    default:
      return ['-preset', x264Preset, '-sc_threshold', '0'];
  }
}

const TONE_MAP_FILTERS = [
  'zscale=t=linear:npl=100',
  'format=gbrpf32le',
  'zscale=p=bt709',
  'tonemap=hable:desat=0',
  'zscale=t=bt709:m=bt709:r=tv',
];

/** HDR survives only in HEVC: a profile that fell back to H.264 maps it to SDR. */
function keepsHdr(run: VideoEncoding, profile: TranscodeProfile): boolean {
  return !!run.plan.video?.hdr && profile.encoder.startsWith('hevc_');
}

function videoFilters(run: VideoEncoding, profile: TranscodeProfile): string {
  const { width, height } = run.plan.video as NonNullable<PlaybackPlan['video']>;
  const hdr = keepsHdr(run, profile);
  const toneMap = !hdr && run.source.video.hdr && run.toneMapping;
  const filters: string[] = [];

  if (profile.decode === 'cuda') {
    filters.push(`scale_cuda=${width}:${height}:format=${toneMap || hdr ? 'p010le' : 'yuv420p'}`);
    // Only for SDR clients or without HEVC: there is no GPU tone mapping in the bundled ffmpeg: scale on the GPU, map on the CPU
    if (toneMap) {
      filters.push('hwdownload', 'format=p010le', ...TONE_MAP_FILTERS, 'format=yuv420p');
    }
    return filters.join(',');
  }

  if (run.source.video.interlaced) filters.push('yadif');
  // Scaling first leaves fewer pixels to tone map
  filters.push(toneMap ? `zscale=${width}:${height}` : `scale=${width}:${height}`);
  if (toneMap) filters.push(...TONE_MAP_FILTERS);
  if (profile.encoder.endsWith('_vaapi')) {
    filters.push(`format=${hdr ? 'p010' : 'nv12'}`, 'hwupload');
  } else {
    filters.push(`format=${hdr ? 'p010le' : 'yuv420p'}`);
  }
  return filters.join(',');
}

export function decodeArgs(profile: TranscodeProfile | undefined): string[] {
  if (!profile) return [];
  const args = profile.encoder.endsWith('_vaapi') ? ['-vaapi_device', VAAPI_DEVICE] : [];
  if (profile.decode === 'cuda') args.push('-hwaccel', 'cuda', '-hwaccel_output_format', 'cuda');
  if (profile.decode === 'auto') args.push('-hwaccel', 'auto');
  return args;
}

/** What the video needs to be encoded, whether to segments or to a single file. */
export type VideoEncoding = Pick<HlsRun, 'source' | 'plan' | 'profile' | 'preset' | 'toneMapping'>;

export function videoArgs(run: VideoEncoding): string[] {
  const { plan, profile, preset } = run;
  if (plan.mode !== 'transcode' || !plan.video || !profile) return ['-c:v', 'copy'];

  const bitrate = plan.video.bitrate;
  return [
    '-vf',
    videoFilters(run, profile),
    '-c:v',
    profile.encoder,
    ...presetArgs(profile, preset),
    ...(keepsHdr(run, profile) ? ['-profile:v', 'main10'] : []),
    '-b:v',
    `${bitrate}k`,
    '-maxrate',
    `${bitrate}k`,
    '-bufsize',
    `${bitrate * 2}k`,
  ];
}

function audioArgs(plan: PlaybackPlan): string[] {
  const { audio } = plan;
  if (!audio) return [];
  if (audio.codec === 'copy') return ['-c:a', 'copy'];
  return ['-c:a', audio.codec, '-ac', String(audio.channels), '-b:a', `${audio.bitrate}k`];
}

export function buildHlsArguments(run: HlsRun): string[] {
  const { plan, boundaries, startSegment } = run;
  const start = boundaries[startSegment];
  const copyVideo = plan.mode !== 'transcode';
  const args = ['-nostdin', '-hide_banner', '-loglevel', 'error', ...decodeArgs(run.profile)];

  const coarse = run.source.coarseSeek && startSegment > 0;
  if (run.bufferSeconds > 0) {
    // What coarse seeking reads before the segment is not part of the buffer
    const burst = run.bufferSeconds + (coarse ? COARSE_SEEK_MARGIN : 0);
    args.push('-readrate', '1', '-readrate_initial_burst', String(burst));
  }
  // Timestamp of the file where this run starts, for the files read with coarse seeking
  const trimAt = run.source.startTime + start - (copyVideo ? COARSE_COPY_MARGIN : 0);
  if (coarse) {
    if (start > COARSE_SEEK_MARGIN) args.push('-ss', (start - COARSE_SEEK_MARGIN).toFixed(3));
  } else if (startSegment > 0) {
    if (copyVideo) {
      args.push('-noaccurate_seek', '-ss', (start + COPY_SEEK_MARGIN).toFixed(3));
    } else {
      args.push('-ss', start.toFixed(3));
    }
  }

  args.push('-i', run.input);
  // The exact cut moves the timestamps to zero: put them back where they were
  if (coarse) args.push('-ss', trimAt.toFixed(3), '-output_ts_offset', trimAt.toFixed(3));
  args.push('-map', '0:v:0');
  if (plan.audio) args.push('-map', `0:${plan.audio.index}`);
  args.push(...videoArgs(run));
  // A keyframe exactly where each segment of the playlist starts (t counts from the seek point)
  if (!copyVideo)
    args.push('-force_key_frames', `expr:gte(t,n_forced*${TRANSCODE_SEGMENT_SECONDS})`);
  args.push(...audioArgs(plan), '-sn', '-dn');

  // Cut points counted from the first frame of this run
  const cuts = boundaries.slice(startSegment + 1).map((time) => (time - start).toFixed(3));

  args.push(
    // Every run keeps the timestamps of the file, so segments of different runs fit together
    '-copyts',
    '-muxdelay',
    '0',
    '-muxpreload',
    '0',
    '-max_muxing_queue_size',
    '1024',
    '-f',
    'segment',
    '-segment_format',
    'mpegts',
    // One muxer for the whole run: a new one per segment restarts the continuity counters, and the
    // player takes the first frame of every segment for corrupt
    '-individual_header_trailer',
    '0',
    '-segment_format_options',
    'mpegts_flags=+resend_headers+initial_discontinuity',
    '-segment_times',
    cuts.length ? cuts.join(',') : '999999',
    '-segment_time_delta',
    '0.05',
    '-segment_start_number',
    String(startSegment),
    '-segment_list',
    path.join(run.outputDir, SEGMENT_LIST_FILE),
    '-segment_list_type',
    'csv',
    path.join(run.outputDir, '%d.ts'),
  );
  return args;
}
