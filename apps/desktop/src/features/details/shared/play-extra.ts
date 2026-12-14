import type { ExtrasOwner } from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import type { NavigateFunction } from 'react-router';
import { stopMusic } from '@/features/music-player/hooks/use-music-player-mpv';
import { goToPlayer } from '@/shared/transitions/screen-cover';

interface PlayableExtra {
  title: string;
  subtitle?: string;
  year?: number;
  src: string;
}

function getExtraPlayerPath(extra: PlayableExtra, owner: ExtrasOwner, ownerTitle?: string): string {
  const params = new URLSearchParams({
    ...owner,
    path: extra.src,
    title: ownerTitle ? `${ownerTitle} - ${extra.title}` : extra.title,
  });
  if (extra.subtitle) params.set('subtitle', extra.subtitle);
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
