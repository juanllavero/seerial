import type { ExtrasOwner, LiveVersion } from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import type { NavigateFunction } from 'react-router';
import { useLiveQueueStore } from '@/features/details/shared/live-queue.store';
import { stopMusic } from '@/features/music-player/hooks/use-music-player-mpv';
import { goToPlayer } from '@/shared/transitions/screen-cover';

interface PlayableExtra {
  title: string;
  subtitle?: string;
  year?: number;
  src: string;
  /** Of a movie's video: the audio and subtitles picked in the movie are the ones to play */
  videoId?: string;
  /** Seconds of the file: only that part is played */
  start?: number;
  end?: number;
}

export function getExtraPlayerPath(
  extra: PlayableExtra,
  owner: ExtrasOwner,
  ownerTitle?: string,
  options: { live?: boolean } = {},
): string {
  const params = new URLSearchParams({
    ...owner,
    path: extra.src,
    title: ownerTitle ? `${ownerTitle} - ${extra.title}` : extra.title,
  });
  if (options.live) params.set('live', '1');
  if (extra.subtitle) params.set('subtitle', extra.subtitle);
  if (extra.videoId) params.set('videoId', extra.videoId);
  if (extra.start !== undefined && extra.end !== undefined) {
    params.set('start', String(extra.start));
    params.set('end', String(extra.end));
  }
  // A subtitle that is just the year already shows it
  if (extra.year && extra.subtitle !== String(extra.year)) params.set('year', String(extra.year));

  return `/video-player/file?${params}`;
}

/** Plays an extra video (also the music video of a song) in the video player. */
export async function playExtra(
  navigate: NavigateFunction,
  extra: PlayableExtra,
  owner: ExtrasOwner,
  ownerTitle?: string,
): Promise<void> {
  // The videos and the music share mpv: the music is over
  if (useMusicStore.getState().currentSong) await stopMusic();
  await goToPlayer(() => navigate(getExtraPlayerPath(extra, owner, ownerTitle)));
}

/**
 * Plays a live version of a song. The other ones of the song stay in the queue of the player, to
 * go from one to another.
 */
export async function playLiveVersions(
  navigate: NavigateFunction,
  versions: LiveVersion[],
  index: number,
  owner: ExtrasOwner,
  ownerTitle?: string,
): Promise<void> {
  useLiveQueueStore.getState().start({ versions, index, owner, ownerTitle });
  if (useMusicStore.getState().currentSong) await stopMusic();
  await goToPlayer(() =>
    navigate(getExtraPlayerPath(versions[index], owner, ownerTitle, { live: true })),
  );
}
