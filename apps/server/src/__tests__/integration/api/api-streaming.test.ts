/** biome-ignore-all lint/style/noNonNullAssertion: <Test file> */

import 'reflect-metadata';
import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { UsersRepositoryImpl } from '@/api/v1/users/infrastructure/persistence/repositories/UsersRepositoryImpl';
import { UserType } from '@/utils/constants';
import { createTestApp } from '../../helpers/app-factory';
import { clearAllTables, closeTestDataSource, getTestDataSource } from '../../helpers/test-db';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  videoProcessingService: {
    passthrough: jest.fn(),
  },
  videoTranscodingService: { getPlaylist: jest.fn().mockReturnValue('#EXTM3U') },
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

let app: Express;
let usersRepo: UsersRepositoryImpl;
let userToken: string;
let _adminToken: string;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-api-secret-streaming';
  await getTestDataSource();
  usersRepo = new UsersRepositoryImpl();
  app = createTestApp();
});

afterAll(async () => {
  await closeTestDataSource();
});

beforeEach(async () => {
  const ds = await getTestDataSource();
  await clearAllTables(ds);

  const user = await usersRepo.create({
    username: 'user1',
    type: UserType.NORMAL,
  });
  userToken = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || '', {
    expiresIn: '1h',
  });

  const admin = await usersRepo.create({
    username: 'admin',
    password: 'Admin123!',
    type: UserType.ADMIN,
  });
  _adminToken = jwt.sign({ userId: admin.id, type: admin.type }, process.env.JWT_SECRET || '', {
    expiresIn: '1h',
  });
});

describe('Video Streaming API (Phase 2D)', () => {
  describe('POST /api/video-streaming/passthrough-url (cookieAuth)', () => {
    it('returns 200 with a signed URL for authenticated user', async () => {
      const res = await request(app)
        .post('/api/video-streaming/passthrough-url')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ filePath: '/media/movie.mkv' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.data).toBe('string');
      expect(res.body.data).toContain('/video-streaming/passthrough');
      expect(res.body.data).toContain('token=');
    });

    it('returns a JWT token in the URL', async () => {
      const res = await request(app)
        .post('/api/video-streaming/passthrough-url')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ filePath: '/media/test.mkv', expiresIn: '5m' });

      expect(res.status).toBe(200);
      const url = res.body.data as string;
      const params = new URLSearchParams(url.split('?')[1]);
      const token = params.get('token');
      expect(token).toBeTruthy();

      // Verify the token is a valid JWT
      const decoded = jwt.verify(token!, process.env.JWT_SECRET || '') as Record<string, unknown>;
      expect(decoded).toHaveProperty('path', '/media/test.mkv');
    });

    it('returns 401 without auth token', async () => {
      const res = await request(app)
        .post('/api/video-streaming/passthrough-url')
        .send({ filePath: '/media/movie.mkv' });

      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Playback sessions', () => {
    it('requires authentication to open a session', async () => {
      const res = await request(app)
        .post('/api/video-streaming/sessions')
        .send({ videoId: 'video-1' });

      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(res.body.success).toBe(false);
    });

    it('serves the playlist of a session without a token: its id grants access', async () => {
      const res = await request(app).get('/api/video-streaming/hls/abc123/index.m3u8');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/vnd.apple.mpegurl');
    });

    it('requires authentication to test the speed', async () => {
      const res = await request(app).get('/api/video-streaming/speed-test');

      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    it('requires authentication to close a session', async () => {
      const res = await request(app).delete('/api/video-streaming/sessions/abc');

      expect(res.status).toBeGreaterThanOrEqual(400);
    });
  });
});
