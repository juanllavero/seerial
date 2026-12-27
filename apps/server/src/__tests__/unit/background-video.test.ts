jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  fileSystemService: { getExternalPath: (relative: string) => relative },
}));

import {
  backgroundGainDb,
  pillarboxAspect,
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
