import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  // Saved analyses go to a folder of their own for each run
  fileSystemService: {
    getExternalPath: (relative: string) =>
      require('node:path').join(require('node:os').tmpdir(), `seerial-${process.pid}`, relative),
  },
}));
jest.mock('@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg', () => ({
  executeFfmpeg: jest.fn(),
  executeFfprobe: jest.fn(),
  readFfmpegLog: jest.fn(),
}));

import {
  executeFfprobe,
  readFfmpegLog,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import {
  backgroundGainDb,
  pillarboxAspect,
  prepareBackgroundVideo,
} from '@/api/v1/videos/infrastructure/services/backgroundVideo';

const summary = (lufs: string, peak: string) => `
  Integrated loudness:
    I:         ${lufs} LUFS
    Threshold: -38.0 LUFS

  True peak:
    Peak:      ${peak} dBFS
`;

describe('loudness of background videos', () => {
  it('raises the quiet ones and lowers the loud ones to the same loudness', () => {
    expect(backgroundGainDb(summary('-27.9', '-14.7'))).toBeCloseTo(13.9);
    expect(backgroundGainDb(summary('-10.0', '0.0'))).toBeCloseTo(-4);
  });

  it('raises less when the peaks would clip', () => {
    expect(backgroundGainDb(summary('-24.0', '-1.0'))).toBeCloseTo(3.5);
  });

  it('is unknown for silence or without a measure', () => {
    expect(backgroundGainDb(summary('-70.0', '-inf'))).toBeUndefined();
    expect(backgroundGainDb('')).toBeUndefined();
  });
});

describe('side bars of background videos', () => {
  it('gives the shape of the picture between them', () => {
    const log = 'crop=1424:1080:248:0\n[cropdetect] crop=1440:1080:240:0\n';

    expect(pillarboxAspect(log, 1920, 1080)).toBeCloseTo(4 / 3);
  });

  it('is nothing without bars, or with a dark area on one side only', () => {
    expect(pillarboxAspect('crop=1920:1080:0:0', 1920, 1080)).toBeUndefined();
    expect(pillarboxAspect('crop=1600:1080:320:0', 1920, 1080)).toBeUndefined();
    expect(pillarboxAspect('', 1920, 1080)).toBeUndefined();
  });
});

describe('saved analysis of background videos', () => {
  const folder = path.join(os.tmpdir(), `seerial-${process.pid}`);
  const file = path.join(folder, 'theme.mp4');

  beforeAll(() => {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(file, 'video');
    jest.mocked(executeFfprobe).mockResolvedValue({
      streams: [{ codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080 }],
    } as never);
    jest.mocked(readFfmpegLog).mockResolvedValue('crop=1440:1080:240:0\n');
  });
  afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));

  it('is not done again after a restart while the file is the same', async () => {
    const first = await prepareBackgroundVideo(file);
    jest.mocked(executeFfprobe).mockClear();

    // A fresh copy of the module has nothing in memory, as a restarted server
    let restarted: typeof prepareBackgroundVideo = prepareBackgroundVideo;
    let probe: typeof executeFfprobe = executeFfprobe;
    jest.isolateModules(() => {
      restarted =
        require('@/api/v1/videos/infrastructure/services/backgroundVideo').prepareBackgroundVideo;
      probe = require('@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg').executeFfprobe;
    });

    expect(await restarted(file)).toEqual(first);
    expect(probe).not.toHaveBeenCalled();
    expect(executeFfprobe).not.toHaveBeenCalled();
  });
});
