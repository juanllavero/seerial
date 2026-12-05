import { spawn } from 'node:child_process';
import { resolveFfmpegPath } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import logger from '@/utils/logger';

const log = logger.child({ category: 'Video Processing' });

export type VideoEncoder =
  | 'h264_nvenc'
  | 'h264_qsv'
  | 'h264_amf'
  | 'h264_videotoolbox'
  | 'h264_vaapi'
  | 'libx264'
  | 'hevc_nvenc'
  | 'hevc_qsv'
  | 'hevc_amf'
  | 'hevc_videotoolbox'
  | 'hevc_vaapi';

/** One way of transcoding: they are tried in order until one works with the file. */
export interface TranscodeProfile {
  encoder: VideoEncoder;
  /** cuda: frames stay on the GPU. auto: GPU decoding when ffmpeg can. none: CPU. */
  decode: 'cuda' | 'auto' | 'none';
}

export interface EncodingCapabilities {
  hardwareEncoders: VideoEncoder[];
  /** HEVC on the same GPU. 10 bit is what HDR needs. */
  hevc?: { encoder: VideoEncoder; tenBit: boolean };
  /** zscale + tonemap, to convert HDR to SDR */
  toneMapping: boolean;
}

export const VAAPI_DEVICE = '/dev/dri/renderD128';

export const getFfmpegExecutable = (): string => resolveFfmpegPath().resolvedPath || 'ffmpeg';

function run(args: string[]): Promise<{ ok: boolean; stdout: string }> {
  return new Promise((resolve) => {
    const child = spawn(getFfmpegExecutable(), args, { stdio: ['ignore', 'pipe', 'ignore'] });
    let stdout = '';
    const timeout = setTimeout(() => child.kill('SIGKILL'), 15000);
    child.stdout?.on('data', (data) => {
      stdout += data.toString('utf8');
    });
    const finish = (ok: boolean) => {
      clearTimeout(timeout);
      resolve({ ok, stdout });
    };
    child.on('error', () => finish(false));
    child.on('close', (code) => finish(code === 0));
  });
}

/** Being listed by ffmpeg says nothing about the machine: each encoder encodes a few frames. */
async function encoderWorks(encoder: VideoEncoder, tenBit = false): Promise<boolean> {
  const vaapi = encoder.endsWith('_vaapi');
  const { ok } = await run([
    '-hide_banner',
    '-v',
    'error',
    ...(vaapi ? ['-vaapi_device', VAAPI_DEVICE] : []),
    '-f',
    'lavfi',
    '-i',
    'color=s=640x360:d=0.2',
    ...(vaapi ? ['-vf', `format=${tenBit ? 'p010' : 'nv12'},hwupload`] : []),
    ...(!vaapi && tenBit ? ['-vf', 'format=p010le'] : []),
    '-c:v',
    encoder,
    // Without the profile, an 8 bit encoder would silently convert the frames
    ...(tenBit ? ['-profile:v', 'main10'] : []),
    '-f',
    'null',
    '-',
  ]);
  return ok;
}

const PLATFORM_ENCODERS: Partial<Record<NodeJS.Platform, VideoEncoder[]>> = {
  win32: ['h264_nvenc', 'h264_qsv', 'h264_amf'],
  darwin: ['h264_videotoolbox'],
  linux: ['h264_nvenc', 'h264_qsv', 'h264_vaapi'],
};

let detection: Promise<EncodingCapabilities> | null = null;

/** Detected once per server run. */
export function detectEncodingCapabilities(): Promise<EncodingCapabilities> {
  detection ??= (async () => {
    const candidates = PLATFORM_ENCODERS[process.platform] ?? [];
    const hardwareEncoders: VideoEncoder[] = [];
    for (const encoder of candidates) {
      if (await encoderWorks(encoder)) hardwareEncoders.push(encoder);
    }
    let hevc: EncodingCapabilities['hevc'];
    const [hardware] = hardwareEncoders;
    if (hardware) {
      const encoder = hardware.replace('h264', 'hevc') as VideoEncoder;
      // The AMF encoder of this ffmpeg has no 10 bit
      const tenBit = encoder !== 'hevc_amf' && (await encoderWorks(encoder, true));
      if (tenBit || (await encoderWorks(encoder))) hevc = { encoder, tenBit };
    }
    const { stdout } = await run(['-hide_banner', '-filters']);
    const toneMapping = /\szscale\s/.test(stdout) && /\stonemap\s/.test(stdout);
    log.info({ hardwareEncoders, hevc, toneMapping }, 'Video encoding capabilities');
    return { hardwareEncoders, hevc, toneMapping };
  })();
  return detection;
}

export function transcodeProfiles(
  capabilities: EncodingCapabilities,
  source: { interlaced: boolean },
  codec: 'h264' | 'hevc' = 'h264',
): TranscodeProfile[] {
  const onGpu = (encoder: VideoEncoder): TranscodeProfile[] => [
    ...(encoder.endsWith('_nvenc') && !source.interlaced
      ? [{ encoder, decode: 'cuda' as const }]
      : []),
    { encoder, decode: 'auto' },
    { encoder, decode: 'none' },
  ];
  const [h264] = capabilities.hardwareEncoders;

  return [
    ...(codec === 'hevc' && capabilities.hevc ? onGpu(capabilities.hevc.encoder) : []),
    // H.264 stays as the fallback of HEVC
    ...(h264 ? onGpu(h264) : []),
    { encoder: 'libx264', decode: 'none' },
  ];
}
