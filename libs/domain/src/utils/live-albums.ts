/** A live album is told by its title: "Live" as a whole word ("Alive" or "Deliver" are not). */
export function isLiveAlbum(title: string | null | undefined): boolean {
  return /\blive\b/i.test(title ?? '');
}

/** The albums apart from the live ones, both in their original order. */
export function splitLiveAlbums<T extends { title?: string | null }>(
  albums: T[],
): { albums: T[]; liveAlbums: T[] } {
  return {
    albums: albums.filter((album) => !isLiveAlbum(album.title)),
    liveAlbums: albums.filter((album) => isLiveAlbum(album.title)),
  };
}
