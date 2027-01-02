import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { EXTERNAL_SUBTITLE_ID_BASE } from '@seerial/domain';
import {
  executeFfmpeg,
  executeFfprobeRaw,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import { detectEncodingCapabilities } from '@/api/v1/videos/infrastructure/services/transcoding/HardwareAcceleration';
import { HlsSessionManager } from '@/api/v1/videos/infrastructure/services/transcoding/HlsSessionManager';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'seerial-hls-test-'));
const config = {
  tempTranscodeFolder: root,
  transcodeBuffer: 0,
  transcodePreset: 'veryfast',
  maxTranscodeProcesses: 1,
};

jest.mock('@/api/v1/servers/infrastructure/services/ServerSettings', () => ({
  loadServerConfig: () => ({ config }),
}));

const film = path.join(root, 'film.mkv');
const hdrFilm = path.join(root, 'hdr.mkv');
const manager = new HlsSessionManager();
const open = (filePath: string, constraints: object, replaces?: string) =>
  manager.openSession({
    userId: 'user',
    filePath,
    constraints,
    allowTranscoding: true,
    replaces,
  });

async function firstKeyframe(file: string): Promise<number> {
  const output = await executeFfprobeRaw([
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'packet=pts_time,flags',
    '-of',
    'csv=p=0',
    file,
  ]);
  const line = output.split(/\r?\n/).find((item) => item.split(',')[1]?.startsWith('K'));
  return Number(line?.split(',')[0]);
}

/** Starts of the segments, from the playlist */
function starts(sessionId: string): number[] {
  let time = 0;
  return [...manager.getPlaylist(sessionId).matchAll(/#EXTINF:([\d.]+)/g)].map((match) => {
    const start = time;
    time += Number(match[1]);
    return start;
  });
}

beforeAll(async () => {
  const subtitles = path.join(root, 'subs.srt');
  fs.writeFileSync(subtitles, '1\n00:00:01,000 --> 00:00:03,000\nHello\n');
  await executeFfmpeg([
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=1280x720:r=24000/1001:d=60',
    '-f',
    'lavfi',
    '-i',
    'sine=d=60',
    '-i',
    subtitles,
    '-map',
    '0',
    '-map',
    '1',
    '-map',
    '2',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-force_key_frames',
    'expr:gte(t,n_forced*3.7)',
    '-c:a',
    'flac',
    '-c:s',
    'srt',
    film,
  ]);
  await executeFfmpeg([
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=1920x1080:r=24:d=20',
    '-c:v',
    'libx265',
    '-preset',
    'ultrafast',
    '-pix_fmt',
    'yuv420p10le',
    '-color_primaries',
    'bt2020',
    '-color_trc',
    'smpte2084',
    '-colorspace',
    'bt2020nc',
    hdrFilm,
  ]);
}, 120000);

afterAll(async () => {
  manager.closeAll();
  await new Promise((resolve) => setTimeout(resolve, 1000));
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

describe.each(['remux', 'transcode'] as const)('%s session', (mode) => {
  it('serves segments that start where the playlist says, also after seeking', async () => {
    const { sessionId = '', mode: chosen } = await open(film, { minimumMode: mode });
    expect(chosen).toBe(mode);
    const times = starts(sessionId);

    // In this order: from the start, a jump forward, a jump back
    for (const index of [0, times.length - 3, 2]) {
      const segment = await manager.getSegment(sessionId, index);
      expect(Math.abs((await firstKeyframe(segment)) - times[index])).toBeLessThan(0.1);
    }
    manager.closeSession(sessionId, 'user');
  }, 120000);
});

it('plays a whole session over HTTP without decoding errors', async () => {
  const { sessionId = '' } = await open(film, { maxBitrate: 1500 });
  const server = http.createServer(async (req, res) => {
    const name = String(req.url).slice(1);
    if (name === 'index.m3u8') return res.end(manager.getPlaylist(sessionId));
    return fs
      .createReadStream(await manager.getSegment(sessionId, Number.parseInt(name, 10)))
      .pipe(res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  const output = path.join(root, 'played.mkv');

  // Consecutive segments must join without damaged packets
  const joined = path.join(root, 'joined.ts');
  const parts: Buffer[] = [];
  for (const index of [0, 1, 2]) {
    parts.push(fs.readFileSync(await manager.getSegment(sessionId, index)));
  }
  fs.writeFileSync(joined, Buffer.concat(parts));
  const warnings = await executeFfprobeRaw([
    '-v',
    'error',
    '-show_entries',
    'packet=flags',
    '-of',
    'csv=p=0',
    joined,
  ]);
  expect(warnings).not.toContain('C');

  await executeFfmpeg([
    '-v',
    'error',
    '-i',
    `http://127.0.0.1:${port}/index.m3u8`,
    '-c',
    'copy',
    output,
  ]);
  server.close();

  const probe = await executeFfprobeRaw([
    '-v',
    'error',
    '-show_entries',
    'format=duration:stream=codec_name',
    '-of',
    'csv=p=0',
    output,
  ]);
  expect(probe).toMatch(/hevc|h264/);
  expect(probe).toContain('eac3');
  expect(Math.abs(Number(probe.trim().split(/\r?\n/).pop()) - 60)).toBeLessThan(1);
  manager.closeSession(sessionId, 'user');
}, 120000);

it('handles timestamps that do not start at zero, with a limited buffer', async () => {
  const offsetFilm = path.join(root, 'offset.m2ts');
  await executeFfmpeg([
    '-v',
    'error',
    '-i',
    film,
    '-map',
    '0:v',
    '-map',
    '0:a',
    '-c:v',
    'copy',
    '-c:a',
    'ac3',
    '-output_ts_offset',
    '600',
    offsetFilm,
  ]);
  config.transcodeBuffer = 10;
  try {
    for (const minimumMode of ['remux', 'transcode'] as const) {
      const { sessionId = '' } = await open(offsetFilm, { minimumMode });
      const times = starts(sessionId);
      const first = await firstKeyframe(await manager.getSegment(sessionId, 0));
      const started = Date.now();
      // A seek: encoding restarts there and must not wait as if it were far ahead
      const later = await firstKeyframe(await manager.getSegment(sessionId, 4));

      expect(Date.now() - started).toBeLessThan(8000);
      expect(Math.abs(later - first - times[4])).toBeLessThan(0.1);
      manager.closeSession(sessionId, 'user');
    }
  } finally {
    config.transcodeBuffer = 0;
  }
}, 120000);

it('keeps HDR in HEVC when the GPU can encode it', async () => {
  const { hevc } = await detectEncodingCapabilities();
  if (!hevc?.tenBit) return;
  const { sessionId = '' } = await open(hdrFilm, { minimumMode: 'transcode', maxHeight: 720 });
  const segment = await manager.getSegment(sessionId, 1);
  const probe = await executeFfprobeRaw([
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=codec_name,height,pix_fmt,color_transfer,color_primaries',
    '-of',
    'default=nw=1',
    segment,
  ]);

  expect(probe).toContain('codec_name=hevc');
  expect(probe).toContain('height=720');
  expect(probe).toContain('pix_fmt=yuv420p10le');
  expect(probe).toContain('color_transfer=smpte2084');
  expect(probe).toContain('color_primaries=bt2020');
  manager.closeSession(sessionId, 'user');
}, 120000);

it('changes the quality of a session without breaking the stream', async () => {
  const { sessionId = '' } = await open(film, { maxBitrate: 1000 });
  const describeSegment = async (index: number) => {
    const file = await manager.getSegment(sessionId, index);
    const height = await executeFfprobeRaw([
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'stream=height',
      '-of',
      'csv=p=0',
      file,
    ]);
    return { data: fs.readFileSync(file), height: Number.parseInt(height, 10), file };
  };
  const times = starts(sessionId);

  const before = [await describeSegment(0), await describeSegment(1)];
  expect(manager.changeQuality(sessionId, 'user', 8000)).toBeGreaterThan(1000);
  const after = [await describeSegment(2), await describeSegment(3)];

  expect(before[0].height).toBe(480);
  expect(after[0].height).toBe(720);
  const first = await firstKeyframe(before[0].file);
  expect(Math.abs((await firstKeyframe(after[0].file)) - first - times[2])).toBeLessThan(0.1);
  // The joined stream, as the player reads it, decodes through the change of resolution
  const joined = path.join(root, 'switched.ts');
  fs.writeFileSync(joined, Buffer.concat([...before, ...after].map((item) => item.data)));
  await executeFfmpeg(['-v', 'error', '-xerror', '-i', joined, '-map', '0:v', '-f', 'null', '-']);
  manager.closeSession(sessionId, 'user');
}, 120000);

it('converts HDR to SDR for a client that cannot show it', async () => {
  const { sessionId = '' } = await open(hdrFilm, {
    minimumMode: 'transcode',
    maxHeight: 720,
    videoCodecs: ['h264'],
  });
  const segment = await manager.getSegment(sessionId, 1);
  const probe = await executeFfprobeRaw([
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=codec_name,height,pix_fmt,color_transfer',
    '-of',
    'default=nw=1',
    segment,
  ]);

  expect(probe).toContain('height=720');
  expect(probe).toContain('pix_fmt=yuv420p');
  expect(probe).toContain('color_transfer=bt709');
  manager.closeSession(sessionId, 'user');
}, 120000);

it('extracts a subtitle track of the file', async () => {
  const { sessionId = '' } = await open(film, { minimumMode: 'remux' });
  let subtitle = await manager.prepareSubtitle(sessionId, 'user', 2);
  for (let i = 0; !subtitle.ready && i < 50; i++) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    subtitle = await manager.prepareSubtitle(sessionId, 'user', 2);
  }

  const file = manager.getSubtitlePath(sessionId, subtitle.file ?? '');
  expect(fs.readFileSync(file, 'utf8')).toContain('Hello');
  manager.closeSession(sessionId, 'user');
}, 60000);

it('sends ASS subtitles with the fonts of the video', async () => {
  const subtitles = path.join(root, 'styled.es.ass');
  fs.writeFileSync(
    subtitles,
    [
      '[Script Info]',
      'ScriptType: v4.00+',
      '',
      '[Events]',
      'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
      'Dialogue: 0,0:00:01.00,0:00:03.00,Default,,0,0,0,,Styled',
      '',
    ].join('\n'),
  );
  const font = path.join(root, 'font.ttf');
  fs.writeFileSync(font, 'not really a font');
  const styled = path.join(root, 'styled.mkv');
  await executeFfmpeg([
    ...['-v', 'error', '-i', film, '-i', subtitles],
    ...['-map', '0:v', '-map', '0:a', '-map', '1', '-c', 'copy'],
    ...['-attach', font, '-metadata:s:t', 'mimetype=application/x-truetype-font', styled],
  ]);
  const { sessionId = '' } = await open(styled, { minimumMode: 'remux' });

  // The track of the file, and the one of the file next to it
  for (const trackId of [2, EXTERNAL_SUBTITLE_ID_BASE]) {
    let subtitle = await manager.prepareSubtitle(sessionId, 'user', trackId);
    for (let i = 0; !subtitle.ready && i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      subtitle = await manager.prepareSubtitle(sessionId, 'user', trackId);
    }
    const probe = await executeFfprobeRaw([
      ...['-v', 'error', '-show_entries', 'stream=codec_name:stream_tags=filename'],
      ...['-of', 'csv=p=0', manager.getSubtitlePath(sessionId, subtitle.file ?? '')],
    ]);
    expect(probe).toContain('ass');
    expect(probe).toContain('font.ttf');
  }
  manager.closeSession(sessionId, 'user');
}, 60000);

it('limits the simultaneous transcodes, not counting the replaced session', async () => {
  const first = await open(film, { minimumMode: 'transcode' });

  await expect(open(film, { minimumMode: 'transcode' })).rejects.toMatchObject({ statusCode: 429 });
  const second = await open(film, { minimumMode: 'transcode' }, first.sessionId);
  expect(second.mode).toBe('transcode');
  expect(() => manager.getPlaylist(first.sessionId ?? '')).toThrow();
  manager.closeSession(second.sessionId ?? '', 'user');
}, 60000);
