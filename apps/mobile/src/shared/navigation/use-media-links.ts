import { type Href, useRouter, useSegments } from 'expo-router';
import { useCallback, useMemo } from 'react';

type TabName = 'home' | 'library' | 'search';
const TABS: TabName[] = ['home', 'library', 'search'];

type DetailKind = 'album' | 'artist' | 'playlist' | 'catalog-album' | 'catalog-artist';

/**
 * Detail pages (album, artist, playlist, catalog pages) open inside the current tab, like Apple
 * Music, so the tab bar and the mini player stay visible.
 */
export function useMediaLinks() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const tab = (TABS.find((name) => segments.includes(name)) ?? 'library') as TabName;

  const open = useCallback(
    (kind: DetailKind, id: string) => {
      router.push(`/${tab}/${kind}/${encodeURIComponent(id)}` as Href);
    },
    [router, tab],
  );

  return useMemo(
    () => ({
      tab,
      openAlbum: (id: string) => open('album', id),
      openArtist: (id: string) => open('artist', id),
      openPlaylist: (id: string) => open('playlist', id),
      openCatalogAlbum: (id: string) => open('catalog-album', id),
      openCatalogArtist: (id: string) => open('catalog-artist', id),
    }),
    [open, tab],
  );
}
