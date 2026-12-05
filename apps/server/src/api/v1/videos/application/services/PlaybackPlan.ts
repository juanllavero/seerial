/**
 * Decides how a video is delivered to a client:
 * - direct: the original file, untouched.
 * - remux: same video, only the audio is converted (E-AC-3 / AC-3 up to 5.1) and one track is sent.
 * - transcode: video re-encoded on the GPU to HEVC (keeping HDR) when it and the client can,
 *   to H.264 SDR otherwise. Audio as in remux.
 */

export type PlaybackMode = 'direct' | 'remux' | 'transcode';

export interface SourceVideo {
  codec: string;
  width: number;
  height: number;
  /** PQ or HLG */
  hdr: boolean;
  interlaced: boolean;
  /** kbps, without the audio */
  bitrate: number;
}

export interface SourceAudio {
  /** ffprobe stream index */
  index: number;
  codec: string;
  channels: number;
  /** kbps, 0 when the file does not say */
  bitrate: number;
}

export interface SourceMedia {
  duration: number;
  /** Seconds, first timestamp of the file */
  startTime: number;
  /** MPEG-TS (and M2TS): seeking lands anywhere near the requested time */
  coarseSeek?: boolean;
  /** kbps of the whole file */
  bitrate: number;
  video: SourceVideo;
  audio: SourceAudio[];
}

export interface ClientConstraints {
  /** ffmpeg codec names the client plays. Without it, any. */
  videoCodecs?: string[];
  audioCodecs?: string[];
  /** Audio the client cannot output (e.g. bitstreams its receiver does not decode) */
  excludedAudioCodecs?: string[];
  /** false: the client cannot show HDR */
  hdr?: boolean;
  /** What the HEVC encoder of the server can write, if it has one */
  hevcEncoder?: '8bit' | '10bit';
  maxHeight?: number;
  /** kbps the connection (or the user's limit) allows. Without it, no limit. */
  maxBitrate?: number;
  /** Lightest delivery to consider, for a client that already failed with a lighter one. */
  minimumMode?: PlaybackMode;
}

export interface VideoTarget {
  codec: 'h264' | 'hevc';
  /** The HDR of the source is kept */
  hdr: boolean;
  width: number;
  height: number;
  /** kbps */
  bitrate: number;
}

export interface AudioTarget {
  index: number;
  codec: 'copy' | 'eac3' | 'ac3';
  channels: number;
  /** kbps, 0 when copied */
  bitrate: number;
}

export interface PlaybackPlan {
  mode: PlaybackMode;
  audio?: AudioTarget;
  /** Only when transcoding */
  video?: VideoTarget;
}

/** What MPEG-TS segments carry as they are: other codecs are always transcoded. */
const REMUXABLE_VIDEO_CODECS = ['h264', 'hevc', 'mpeg2video'];
const COPYABLE_AUDIO_CODECS = ['eac3', 'ac3'];

const DEFAULT_TRANSCODE_BITRATE = 12000;
const MIN_VIDEO_BITRATE = 500;

function playsAudio(constraints: ClientConstraints, codec: string): boolean {
  return (
    (constraints.audioCodecs?.includes(codec) ?? true) &&
    !constraints.excludedAudioCodecs?.includes(codec)
  );
}

function audioTarget(source: SourceMedia, constraints: ClientConstraints, index?: number) {
  const audio = source.audio.find((track) => track.index === index) ?? source.audio[0];
  if (!audio) return undefined;

  const supports = (codec: string) => playsAudio(constraints, codec);
  const tight = constraints.maxBitrate !== undefined && constraints.maxBitrate < 4000;

  // Dolby Digital (Plus) tracks are sent as they are: re-encoding would drop Atmos
  if (COPYABLE_AUDIO_CODECS.includes(audio.codec) && supports(audio.codec) && !tight) {
    return { index: audio.index, codec: 'copy', channels: audio.channels, bitrate: 0 } as const;
  }

  const codec = supports('eac3') ? 'eac3' : 'ac3';
  const channels = Math.min(Math.max(audio.channels, 1), 6);
  const surround = channels > 2;
  let bitrate = surround ? 640 : 192;
  if (tight) bitrate = surround ? 384 : 128;
  return { index: audio.index, codec, channels, bitrate } as const;
}

function videoTarget(source: SourceMedia, constraints: ClientConstraints, audioBitrate: number) {
  const { video } = source;
  const budget = constraints.maxBitrate
    ? constraints.maxBitrate - audioBitrate
    : DEFAULT_TRANSCODE_BITRATE;
  const hevc =
    constraints.hevcEncoder !== undefined && (constraints.videoCodecs?.includes('hevc') ?? true);
  const hdr = hevc && video.hdr && constraints.hevcEncoder === '10bit' && constraints.hdr !== false;
  // Never more bits than the original has (H.264 needs about 1.5x what HEVC / AV1 / VP9 do)
  const efficient = ['hevc', 'av1', 'vp9'].includes(video.codec);
  const sourceCap = video.bitrate ? video.bitrate * (efficient && !hevc ? 1.5 : 1) : budget;
  const bitrate = Math.round(Math.max(MIN_VIDEO_BITRATE, Math.min(budget, sourceCap)));

  // The resolution that still looks good at the allowed bitrate (not at the capped one)
  // HEVC looks about as good with 30% fewer bits
  const quality = hevc ? budget * 1.4 : budget;
  let tier = 480;
  if (quality >= 16000) tier = 2160;
  else if (quality >= 5000) tier = 1080;
  else if (quality >= 2000) tier = 720;
  const maxHeight = Math.min(tier, constraints.maxHeight ?? tier);

  // Fit in the 16:9 box of that tier, so ultrawide films are limited by their width
  const scale = Math.min(1, maxHeight / video.height, (maxHeight * 16) / 9 / video.width);
  const even = (value: number) => Math.max(2, Math.round((value * scale) / 2) * 2);
  return {
    codec: hevc ? ('hevc' as const) : ('h264' as const),
    hdr,
    width: even(video.width),
    height: even(video.height),
    bitrate,
  };
}

/** kbps of what a plan sends, 0 when the file does not say. */
export function planBitrate(source: SourceMedia, plan: PlaybackPlan): number {
  if (plan.mode === 'direct') return source.bitrate;
  const { audio } = plan;
  const original = source.audio.find((track) => track.index === audio?.index)?.bitrate;
  const audioBitrate = !audio ? 0 : audio.codec === 'copy' ? original || 640 : audio.bitrate;
  const videoBitrate = plan.video?.bitrate ?? source.video.bitrate;
  return videoBitrate ? videoBitrate + audioBitrate : 0;
}

export function planPlayback(
  source: SourceMedia,
  constraints: ClientConstraints = {},
  audioIndex?: number,
): PlaybackPlan {
  const { video } = source;
  const audio = audioTarget(source, constraints, audioIndex);
  const sourceAudio = source.audio.find((track) => track.index === audio?.index);
  const { minimumMode = 'direct', maxBitrate } = constraints;

  const videoPlayable =
    (constraints.videoCodecs?.includes(video.codec) ?? true) &&
    video.height <= (constraints.maxHeight ?? video.height);
  const audioPlayable = !sourceAudio || playsAudio(constraints, sourceAudio.codec);
  const fits = !maxBitrate || (source.bitrate > 0 && source.bitrate <= maxBitrate);

  if (minimumMode === 'direct' && videoPlayable && audioPlayable && fits) {
    return { mode: 'direct' };
  }

  const remuxAudioBitrate =
    audio?.codec === 'copy' ? (sourceAudio?.bitrate ?? 640) : audio?.bitrate;
  const remuxFits =
    !maxBitrate || (video.bitrate > 0 && video.bitrate + (remuxAudioBitrate ?? 0) <= maxBitrate);

  if (
    minimumMode !== 'transcode' &&
    videoPlayable &&
    remuxFits &&
    REMUXABLE_VIDEO_CODECS.includes(video.codec)
  ) {
    return { mode: 'remux', audio };
  }

  return {
    mode: 'transcode',
    audio,
    video: videoTarget(source, constraints, remuxAudioBitrate ?? 0),
  };
}
