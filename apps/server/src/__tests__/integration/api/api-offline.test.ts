import 'reflect-metadata';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createTestApp } from '../../helpers/app-factory';
import { closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  offlineMediaService: {},
  fileSystemService: {
    getExternalPath: jest.fn().mockReturnValue('/test'),
    getFileStatsSync: (file: string) => jest.requireActual('node:fs').statSync(file),
  },
}));

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'seerial-offline-api-'));
const file = path.join(folder, 'film.mkv');

beforeAll(async () => {
  process.env.JWT_SECRET = 'offline-secret';
  fs.writeFileSync(file, '0123456789');
  await getTestDataSource();
});

afterAll(async () => {
  fs.rmSync(folder, { recursive: true, force: true });
  await closeTestDataSource();
});

const sign = (claims: object) => jwt.sign(claims, 'offline-secret', { expiresIn: '1h' });

describe('Offline downloads API', () => {
  it('requires a session to ask for a video', async () => {
    const res = await request(createTestApp())
      .post('/api/offline/videos/v1')
      .send({ quality: 'original' });

    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it('resumes a download with a range', async () => {
    const token = sign({ userId: 'u', path: file, purpose: 'offline-file' });
    const res = await request(createTestApp())
      .get(`/api/offline/file?token=${token}`)
      .set('Range', 'bytes=4-')
      .buffer(true);

    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toBe('bytes 4-9/10');
    expect(Buffer.from(res.body).toString()).toBe('456789');
  });

  it('refuses a token that was not signed for downloads', async () => {
    const token = sign({ userId: 'u', path: file });
    const res = await request(createTestApp()).get(`/api/offline/file?token=${token}`);

    expect(res.status).toBe(403);
  });
});
