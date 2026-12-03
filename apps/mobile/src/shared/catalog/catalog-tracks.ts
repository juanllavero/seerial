import type { CatalogTrack, MusicTrack } from '@seerial/domain';

/** Prefix of the queue ids of catalog tracks (library songs use their own id) */
export const CATALOG_ID_PREFIX = 'catalog-';

/**
 * Turns a catalog track into a playable track. When the user already has the song, the library
 * version is played (its quality, its Dolby Atmos, its lyrics).
 */
export function catalogToMusicTrack(track: CatalogTrack): MusicTrack {
  const songId = track.libraryMatch?.songId;
  return {
    id: songId ?? `${CATALOG_ID_PREFIX}${track.id}`,
    source: songId ? 'library' : 'catalog',
    catalogId: track.id,
    catalogAlbumId: track.albumId,
    catalogArtistId: track.artists[0]?.id ?? null,
    title: track.title,
    artists: track.artists.map((artist) => artist.name),
    albumId: null,
    albumTitle: track.albumTitle,
    albumArtists: [],
    coverSrc: track.coverUrl,
    duration: track.duration,
    trackNumber: track.trackNumber,
    discNumber: track.discNumber,
    codec: 'aac',
    hasDolbyAtmos: false,
    isLossless: false,
    explicit: track.explicit,
  };
}

export const isCatalogTrack = (track: MusicTrack): boolean => track.source === 'catalog';

/** Stream endpoint the native engine calls for a track */
export function streamPathOf(track: MusicTrack): string | undefined {
  return isCatalogTrack(track) && track.catalogId
    ? `/catalog/tracks/${track.catalogId}/stream`
    : undefined;
}
