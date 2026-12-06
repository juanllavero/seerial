import { getCatalog } from './catalog';
import { songKey } from './types';

/** The downloaded file of a song, by the path the server knows it by. */
export function downloadedSongFile(fileSrc: string | undefined): string | undefined {
  if (!fileSrc) return undefined;
  const { albums, playlists, entries } = getCatalog();
  for (const record of [...Object.values(albums), ...Object.values(playlists)]) {
    const song = record.songs?.find((item) => item.fileSrc === fileSrc);
    const entry = song?.id ? entries[songKey(song.id)] : undefined;
    if (entry?.status === 'done') return entry.path;
  }
  return undefined;
}
