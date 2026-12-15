import { useMemo } from 'react';
import type { QueueEntry, VideoQueue } from './use-video-queue';

/** What follows the video being played: the next episode or the next video of the movie. */
export interface NextVideo extends QueueEntry {
  headingKey: 'nextEpisode' | 'nextVideo';
}

export function useNextVideo({ kind, entries, index }: VideoQueue): NextVideo | null {
  return useMemo(() => {
    const next = index === -1 ? undefined : entries[index + 1];
    if (!next) return null;
    return { ...next, headingKey: kind === 'episode' ? 'nextEpisode' : 'nextVideo' };
  }, [kind, entries, index]);
}
