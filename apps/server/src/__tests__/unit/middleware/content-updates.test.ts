import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import {
  classifyContentEdit,
  createContentUpdatesMiddleware,
} from '@/middleware/content-updates.middleware';

describe('classifyContentEdit', () => {
  it.each([
    ['PATCH', '/api/movies/m1'],
    ['PATCH', '/api/series/show/s1'],
    ['PATCH', '/api/seasons/s1'],
    ['PATCH', '/api/episodes/e1'],
    ['PATCH', '/api/albums/a1'],
    ['PATCH', '/api/artists/a1'],
    ['PATCH', '/api/songs/s1'],
    ['PATCH', '/api/songs/s1/live-versions/order'],
    ['DELETE', '/api/collections/c1'],
    ['POST', '/api/collections/c1/albums/a1'],
    ['POST', '/api/collections/c1/items/order'],
    ['PATCH', '/api/libraries/order'],
    ['PATCH', '/api/libraries/l1/order'],
    ['PUT', '/api/playlists/order'],
    ['PATCH', '/api/music/playlists/p1/order'],
    ['DELETE', '/api/playlists/p1/songs/s1'],
  ])('%s %s edits data', (method, path) => {
    expect(classifyContentEdit(method, path)).toBe('data');
  });

  it.each([
    '/api/artwork/movie/m1/upload',
    '/api/artwork/series/s1/logo',
    '/api/images',
    '/api/downloads/image',
  ])('POST %s edits images', (path) => {
    expect(classifyContentEdit('POST', path)).toBe('images');
  });

  it.each([
    ['GET', '/api/movies/m1'],
    ['GET', '/api/artwork/movie/m1'],
    ['POST', '/api/movies/m1/watch-state'],
    ['PATCH', '/api/watch-lists/watch-state'],
    ['PATCH', '/api/videos/v1/track-selection'],
    ['POST', '/api/music/plays'],
    ['POST', '/api/video-streaming/sessions'],
    ['DELETE', '/api/video-streaming/sessions/x'],
    ['POST', '/api/albums/a1/metadata'],
    ['PATCH', '/api/users/u1'],
    ['PATCH', '/movies/m1'],
  ])('%s %s is not notified', (method, path) => {
    expect(classifyContentEdit(method, path)).toBeNull();
  });
});

describe('createContentUpdatesMiddleware', () => {
  const broadcast = jest.fn();
  const middleware = createContentUpdatesMiddleware({ broadcast });

  const request = (method: string, path: string, statusCode = 200, body?: object) => {
    const res = Object.assign(new EventEmitter(), { statusCode });
    const next = jest.fn();
    middleware({ method, path, body } as Request, res as unknown as Response, next);
    expect(next).toHaveBeenCalledTimes(1);
    return res;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    broadcast.mockClear();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('waits until the edit has been answered', () => {
    const res = request('PATCH', '/api/movies/m1');
    jest.advanceTimersByTime(1000);
    expect(broadcast).not.toHaveBeenCalled();

    res.emit('finish');
    jest.advanceTimersByTime(300);
    expect(broadcast).toHaveBeenCalledWith(
      JSON.stringify({ header: 'CONTENT_UPDATED', body: { images: false } }),
    );
  });

  it('says nothing about an edit that failed', () => {
    request('PATCH', '/api/movies/m1', 403).emit('finish');
    jest.advanceTimersByTime(1000);
    expect(broadcast).not.toHaveBeenCalled();
  });

  it('says that images changed when an edit brings one', () => {
    request('PATCH', '/api/movies/m1', 200, { logoSrc: 'https://x/logo.png' }).emit('finish');
    jest.advanceTimersByTime(300);
    expect(broadcast).toHaveBeenCalledWith(
      JSON.stringify({ header: 'CONTENT_UPDATED', body: { images: true } }),
    );
  });

  it('groups a burst of edits, keeping that images changed', () => {
    request('POST', '/api/artwork/movie/m1/logo').emit('finish');
    request('PATCH', '/api/movies/m1').emit('finish');
    jest.advanceTimersByTime(300);
    expect(broadcast).toHaveBeenCalledTimes(1);
    expect(broadcast).toHaveBeenCalledWith(
      JSON.stringify({ header: 'CONTENT_UPDATED', body: { images: true } }),
    );

    request('PATCH', '/api/movies/m1').emit('finish');
    jest.advanceTimersByTime(300);
    expect(broadcast).toHaveBeenLastCalledWith(
      JSON.stringify({ header: 'CONTENT_UPDATED', body: { images: false } }),
    );
  });
});
