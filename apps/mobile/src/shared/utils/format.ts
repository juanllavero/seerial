import type { MusicArtistRef, MusicTrack } from '@seerial/domain';

/** 3:07, 1:02:45 */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const seconds = Math.floor(totalSeconds % 60);
  const minutes = Math.floor((totalSeconds / 60) % 60);
  const hours = Math.floor(totalSeconds / 3600);
  const pad = (value: number) => value.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** "1 h 12 min", "43 min" */
export function formatTotalDuration(totalSeconds: number): string {
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export function joinArtists(artists: MusicArtistRef[] | string[]): string {
  return artists
    .map((artist) => (typeof artist === 'string' ? artist : artist.name))
    .filter(Boolean)
    .join(', ');
}

/** Artists shown under a track title: its own, or the album ones */
export function trackArtists(track: MusicTrack): string {
  return track.artists.length > 0 ? joinArtists(track.artists) : joinArtists(track.albumArtists);
}

/** "Artists · Year", under the title of the song that is playing */
export function trackSubtitle(track: MusicTrack): string {
  return [trackArtists(track), track.year].filter(Boolean).join(' · ');
}
