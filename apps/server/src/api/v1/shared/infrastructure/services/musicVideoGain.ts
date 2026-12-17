import { matchMusicVideos, normalizeTitle } from './musicVideoMatch';

interface SongWithGain {
  id?: string;
  title: string;
  hasDolbyAtmos?: boolean;
  atmosFileSrc?: string | null;
  atmosMatchGainDb?: number | null;
  volumeGainDb?: number | null;
}

/**
 * Gain (dB) a music or lyrics video plays with: the one of its song, so both sound at the same
 * level. null when the extra is not the video of any of the songs, or its song plays as it is.
 */
export function musicVideoGainDb(
  extra: { title: string; type: string },
  songs: SongWithGain[],
): number | null {
  // Against this extra alone: a song with both a video and a lyrics video is the song of the two
  const ids = new Set(matchMusicVideos(songs, [extra]).map(({ songId }) => songId));
  const name = normalizeTitle(extra.title);
  const [song] = songs
    .filter(({ id }) => id && ids.has(id))
    // "Time" is inside "Time Is Running Out": the closest title is the song
    .sort(
      (a, b) =>
        Number(normalizeTitle(b.title) === name) - Number(normalizeTitle(a.title) === name) ||
        normalizeTitle(b.title).length - normalizeTitle(a.title).length,
    );
  if (!song) return null;

  // A song with an Atmos version is matched to it; one that is itself Atmos is never touched
  if (song.atmosFileSrc) return song.atmosMatchGainDb ?? null;
  if (song.hasDolbyAtmos) return null;
  return song.volumeGainDb ?? null;
}
