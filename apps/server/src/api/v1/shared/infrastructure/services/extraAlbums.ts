import { isLiveAlbum } from '@seerial/domain';

export interface AlbumCandidate {
  id: string;
  title: string;
  year?: string | null;
}

/** The album an extra video belongs to, through the song it is the video of. */
export interface ExtraAlbum {
  albumId: string;
  albumTitle: string;
  albumYear?: string;
  /** The "album" is a single: its videos go with the ones that have no album */
  albumIsSingle: boolean;
}

/** Apple Music style: "Charles - Single" */
export function isSingleAlbum(title: string): boolean {
  return /\s-\s*single$/i.test(title.trim());
}

const yearOf = (album: AlbumCandidate) => Number.parseInt(album.year ?? '', 10) || Number.MAX_SAFE_INTEGER;

/**
 * The album of a video that matches songs of several albums (the one of its release, a best of, a
 * single): a real album over a single, the oldest one among them. Live albums never are: their songs
 * are other recordings. Without candidates, the video has no album.
 */
export function pickExtraAlbum(candidates: AlbumCandidate[]): ExtraAlbum | undefined {
  const studio = candidates.filter((album) => !isLiveAlbum(album.title));
  const albums = studio.filter((album) => !isSingleAlbum(album.title));
  const pool = albums.length > 0 ? albums : studio;
  // `sort` is stable: ties keep the order the albums came in
  const [album] = [...pool].sort((a, b) => yearOf(a) - yearOf(b));
  if (!album) return undefined;

  return {
    albumId: album.id,
    albumTitle: album.title,
    ...(album.year ? { albumYear: album.year } : {}),
    albumIsSingle: isSingleAlbum(album.title),
  };
}
