/**
 * @jest-environment node
 */
import {
  buildIntroDbUrl,
  parseIntroDbResponse,
} from '@/api/v1/shared/infrastructure/services/MediaSegmentsService';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  metadataProvider: {},
}));

describe('TheIntroDB segments', () => {
  it('converts the response to seconds, with open starts and ends', () => {
    expect(
      parseIntroDbResponse({
        tvdb_id: 81189,
        type: 'tv',
        intro: [{ start_ms: null, end_ms: 23000 }],
        recap: [{ start_ms: 25000, end_ms: 134000 }],
        credits: [
          { start_ms: 5801777, end_ms: 6371111 },
          { start_ms: 6408000, end_ms: null },
        ],
      }),
    ).toEqual({
      intro: [{ start: 0, end: 23 }],
      recap: [{ start: 25, end: 134 }],
      credits: [
        { start: 5801.777, end: 6371.111 },
        { start: 6408, end: null },
      ],
      preview: [],
    });
  });

  it('drops the "no segment" entries and is null without any segment', () => {
    expect(
      parseIntroDbResponse({
        intro: [{ start_ms: null, end_ms: 0 }],
        credits: [{ start_ms: 0, end_ms: null }],
        preview: [{ start_ms: 0, end_ms: 0 }],
      }),
    ).toBeNull();
    expect(parseIntroDbResponse({ error: 'no submissions' })).toBeNull();
    expect(parseIntroDbResponse(null)).toBeNull();
  });

  it('asks for an episode by TMDB id and numbers, and a movie by TMDB id only', () => {
    expect(buildIntroDbUrl({ tmdbId: 1396, season: 1, episode: 2, durationMs: 2820000 })).toBe(
      'https://api.theintrodb.org/v4/media?tmdb_id=1396&season=1&episode=2&duration_ms=2820000',
    );
    expect(buildIntroDbUrl({ tmdbId: 603 })).toBe(
      'https://api.theintrodb.org/v4/media?tmdb_id=603',
    );
  });
});
