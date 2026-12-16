import type { LiveVersion } from '@seerial/domain';

type VersionIdentity = Pick<LiveVersion, 'src' | 'start'>;

/**
 * Live versions are not stored, they are found again every time: one is recognized by its video
 * and, when it is a chapter, by where it starts.
 */
export const liveVersionKey = ({ src, start }: VersionIdentity): string =>
  `${src}|${start ?? ''}`;

/**
 * The order to save for a song. Versions that were ordered before and are not in the request keep
 * their place after it: the same song may have other versions in a playlist.
 */
export function mergeLiveVersionOrder(requested: VersionIdentity[], saved: string[]): string[] {
  return [...new Set([...requested.map(liveVersionKey), ...saved])];
}

/**
 * The versions with those of each song in its saved order. The ones without a place in it (a
 * concert added later) go after, as they came.
 */
export function applyLiveVersionOrders(
  versions: LiveVersion[],
  orders: Map<string, string[]>,
): LiveVersion[] {
  if (orders.size === 0) return versions;

  const position = (version: LiveVersion) => {
    const index = orders.get(version.songId)?.indexOf(liveVersionKey(version)) ?? -1;
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };
  const bySong = new Map<string, LiveVersion[]>();
  for (const version of versions) {
    const ofSong = bySong.get(version.songId);
    if (ofSong) ofSong.push(version);
    else bySong.set(version.songId, [version]);
  }
  return [...bySong.values()].flatMap((ofSong) =>
    ofSong.toSorted((a, b) => position(a) - position(b)),
  );
}
