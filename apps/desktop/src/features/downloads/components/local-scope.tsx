import { seerialQueryClient } from '@seerial/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useDownloadsStore } from '../catalog';
import type { Catalog } from '../types';

const SECTIONS = {
  movie: 'movies',
  series: 'series',
  album: 'albums',
  playlist: 'playlists',
} as const;

/** The details on screen no longer have anything downloaded. */
function isGone(catalog: Catalog, pathname: string): boolean {
  const match = /^\/downloads\/details\/(movie|series|album|playlist)\/([^/]+)/.exec(pathname);
  if (!match) return false;
  return !catalog[SECTIONS[match[1] as keyof typeof SECTIONS]][match[2]];
}

/**
 * A cache of its own for the screens filled from the downloads: what they show (only what is
 * downloaded) never mixes with what the server answered.
 */
function LocalScope({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // The answers come from the device, with or without network
          queries: { networkMode: 'always', retry: false, refetchOnWindowFocus: false },
          mutations: { networkMode: 'always' },
        },
      }),
  );

  const { pathname } = useLocation();
  const navigate = useNavigate();
  const gone = useDownloadsStore((state) => isGone(state.catalog, pathname));

  useEffect(() => {
    if (gone) navigate('/downloads', { replace: true });
  }, [gone, navigate]);

  useEffect(() => {
    // Downloads finishing or removed change what these screens show
    const unsubscribe = useDownloadsStore.subscribe((state, previous) => {
      const done = (entries: typeof state.catalog.entries) =>
        Object.values(entries).filter((entry) => entry.status === 'done').length;
      if (done(state.catalog.entries) !== done(previous.catalog.entries)) {
        void client.invalidateQueries();
      }
    });
    return () => {
      unsubscribe();
      // The progress made here also shows in the rest of the app
      void seerialQueryClient.invalidateQueries();
    };
  }, [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export default LocalScope;
