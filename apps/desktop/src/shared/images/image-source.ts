import { getAuthToken } from '@seerial/api';
import { useServerStore } from '@seerial/stores';
import { convertFileSrc, invoke } from '@tauri-apps/api/core';
import { getCatalog } from '@/features/downloads/catalog';
import { useConnectivityStore } from '@/features/downloads/connectivity-store';
import { getImageRevision } from './image-revision';

/**
 * Valid TMDB CDN image size tokens.
 * Posters:   w92 | w154 | w185 | w342 | w500 | w780 | original
 * Backdrops: w300 | w780 | w1280 | original
 * Logos:     w45 | w92 | w154 | w185 | w300 | w500 | original
 * Stills:    w92 | w185 | w300 | original
 */
export type TmdbImageSize =
  | 'w45'
  | 'w92'
  | 'w154'
  | 'w185'
  | 'w300'
  | 'w342'
  | 'w500'
  | 'w780'
  | 'w1280'
  | 'original';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/';
/** How often a token renewed by the server is handed to the image cache. */
const SESSION_SYNC_INTERVAL_MS = 60_000;

let sentSession = '';

function syncImageSession(): void {
  const serverUrl = useServerStore.getState().selectedServer?.url;
  if (!serverUrl) return;

  const token = getAuthToken();
  const session = `${serverUrl}\n${token ?? ''}`;
  if (session === sentSession) return;
  sentSession = session;

  invoke('set_image_session', { key: encodeURIComponent(serverUrl), serverUrl, token }).catch(
    (error: unknown) => {
      sentSession = '';
      console.error('Could not set up the image cache', error);
    },
  );
}

syncImageSession();
useServerStore.subscribe(syncImageSession);
window.setInterval(syncImageSession, SESSION_SYNC_INTERVAL_MS);

interface ImageSourceOptions {
  /** Size of TMDB images. Server images are resized to the same width. */
  tmdbSize?: TmdbImageSize;
  /** Server images with transparency (logos) are always requested as they are. */
  transparent?: boolean;
}

/**
 * Address to put in an `<img>`: TMDB images in the requested size, server images through the disk
 * cache of the app (see src-tauri/src/image_cache.rs) and bundled assets as they are.
 */
export function getImageSrc(
  url: string | undefined,
  { tmdbSize = 'original', transparent = false }: ImageSourceOptions = {},
): string | undefined {
  if (!url) return undefined;

  // The copy kept with a download. With connection, the server has the image of now
  const downloaded = useConnectivityStore.getState().offline && getCatalog().images[url];
  if (downloaded) return convertFileSrc(downloaded, 'seerial-dl');

  if (url.startsWith('http')) {
    if (!url.startsWith(TMDB_IMAGE_BASE)) return url;
    const afterBase = url.slice(TMDB_IMAGE_BASE.length);
    const slashIndex = afterBase.indexOf('/');
    return slashIndex === -1 ? url : `${TMDB_IMAGE_BASE}${tmdbSize}${afterBase.slice(slashIndex)}`;
  }

  // Assets bundled with the client (e.g. /img/fileNotFound.jpg) are not server files
  if (url.startsWith('/img/')) return url;

  const serverUrl = useServerStore.getState().selectedServer?.url;
  if (!serverUrl) return undefined;

  const width = transparent || tmdbSize === 'original' ? '' : `&width=${tmdbSize.slice(1)}`;
  return `${convertFileSrc('local', 'seerial-img')}?s=${encodeURIComponent(serverUrl)}&path=${encodeURIComponent(url)}${width}&v=${getImageRevision()}`;
}

/** Backgrounds cover the whole screen: anything above 1280px needs the original. */
export function getBackdropSize(): TmdbImageSize {
  return window.screen.width * window.devicePixelRatio <= 1280 ? 'w1280' : 'original';
}

/** The image of the home covers 70% of the screen width and is not darkened. */
export function getHeroSize(): TmdbImageSize {
  return window.screen.width * window.devicePixelRatio * 0.7 <= 1536 ? 'w1280' : 'original';
}
