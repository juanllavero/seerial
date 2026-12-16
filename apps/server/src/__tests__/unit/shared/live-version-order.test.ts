import type { LiveVersion } from '@seerial/domain';
import {
  applyLiveVersionOrders,
  liveVersionKey,
  mergeLiveVersionOrder,
} from '@/api/v1/shared/infrastructure/services/liveVersionOrder';

const version = (songId: string, src: string, start?: number): LiveVersion => ({
  songId,
  title: src,
  src,
  start,
});

describe('applyLiveVersionOrders', () => {
  const tokyo = version('s1', 'tokyo.mkv', 120);
  const osaka = version('s1', 'osaka.mkv', 60);
  const single = version('s1', 'single.mkv');

  it('leaves the versions as they come without a saved order', () => {
    expect(applyLiveVersionOrders([tokyo, osaka, single], new Map())).toEqual([
      tokyo,
      osaka,
      single,
    ]);
  });

  it('puts the versions of a song in its saved order', () => {
    const orders = new Map([['s1', [single, tokyo, osaka].map(liveVersionKey)]]);
    expect(applyLiveVersionOrders([tokyo, osaka, single], orders)).toEqual([single, tokyo, osaka]);
  });

  it('puts the versions found later at the end, as they come', () => {
    const orders = new Map([['s1', [liveVersionKey(single)]]]);
    expect(applyLiveVersionOrders([tokyo, osaka, single], orders)).toEqual([single, tokyo, osaka]);
  });

  it('ignores saved versions that are gone', () => {
    const orders = new Map([['s1', ['deleted.mkv|', liveVersionKey(osaka)]]]);
    expect(applyLiveVersionOrders([tokyo, osaka], orders)).toEqual([osaka, tokyo]);
  });

  it('tells apart two chapters of the same concert', () => {
    const encore = version('s1', 'tokyo.mkv', 5400);
    const orders = new Map([['s1', [encore, tokyo].map(liveVersionKey)]]);
    expect(applyLiveVersionOrders([tokyo, encore], orders)).toEqual([encore, tokyo]);
  });

  it('only orders the songs that have a saved order', () => {
    const a = version('s2', 'a.mkv');
    const b = version('s2', 'b.mkv');
    const orders = new Map([['s1', [osaka, tokyo].map(liveVersionKey)]]);
    expect(applyLiveVersionOrders([tokyo, osaka, a, b], orders)).toEqual([osaka, tokyo, a, b]);
  });
});

describe('mergeLiveVersionOrder', () => {
  it('saves the requested order', () => {
    expect(
      mergeLiveVersionOrder([{ src: 'b.mkv' }, { src: 'a.mkv', start: 12.5 }], []),
    ).toEqual(['b.mkv|', 'a.mkv|12.5']);
  });

  it('keeps the versions that were ordered before and are not in this list', () => {
    expect(
      mergeLiveVersionOrder([{ src: 'b.mkv' }, { src: 'a.mkv' }], ['a.mkv|', 'other.mkv|', 'b.mkv|']),
    ).toEqual(['b.mkv|', 'a.mkv|', 'other.mkv|']);
  });
});
