import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  executeFfmpeg,
  executeFfprobe,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import { OfflineMediaService } from '@/api/v1/videos/infrastructure/services/offline/OfflineMediaService';

const mockRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'seerial-offline-test-'));

jest.mock('@/api/v1/servers/infrastructure/services/ServerSettings', () => ({
  loadServerConfig: () => ({ config: { tempTranscodeFolder: mockRoot, maxTranscodeProcesses: 1 } }),
}));

afterAll(() => {
  fs.rmSync(mockRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

it('converts a film keeping every audio and subtitle track', async () => {
  const subtitles = path.join(mockRoot, 'subs.srt');
  const film = path.join(mockRoot, 'film.mkv');
  fs.writeFileSync(subtitles, '1\n00:00:01,000 --> 00:00:03,000\nHello\n');
  await executeFfmpeg([
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=1920x1080:r=24:d=20',
    '-f',
    'lavfi',
    '-i',
    'sine=d=20',
    '-i',
    subtitles,
    '-map',
    '0',
    '-map',
    '2',
    '-map',
    '1',
    '-map',
    '1',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-b:v',
    '20M',
    '-c:a:0',
    'flac',
    '-c:a:1',
    'ac3',
    '-c:s',
    'srt',
    film,
  ]);

  const service = new OfflineMediaService();
  const options = await service.getOptions(film);
  expect(options[0]).toEqual({ quality: 'original', size: fs.statSync(film).size });
  expect(options.map((option) => option.quality)).toContain('720p');

  let job = await service.createJob('user', film, '720p');
  expect((await service.createJob('user', film, '720p')).id).toBe(job.id);
  for (let i = 0; job.status !== 'ready' && job.status !== 'error' && i < 300; i++) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    job = service.getJob(job.id, 'user');
  }

  expect(job.status).toBe('ready');
  const { streams } = await executeFfprobe(job.file ?? '');
  expect(streams[0]).toMatchObject({ codec_type: 'video', height: 720 });
  // Subtitle is stream 1 of the original: audio goes before it in the converted file
  expect(job.tracks).toEqual({ '2': 1, '3': 2, '1': 3 });
  expect(streams.map((stream) => stream.codec_name).slice(1)).toEqual(['eac3', 'ac3', 'subrip']);
  expect(() => service.getJob(job.id, 'other')).toThrow();
  service.deleteJob(job.id, 'user');
  await new Promise((resolve) => setTimeout(resolve, 1500));
  expect(fs.existsSync(job.file ?? '')).toBe(false);
}, 180000);
