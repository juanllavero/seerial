import type { ImageSource } from 'expo-image';
import { useDownloadsStore } from '@/shared/offline/downloads-store';
import { apiBaseUrl, useSessionStore } from '@/shared/session/session-store';

/** Pixel widths requested to the server, so the same cover is cached once per size */
export type ArtworkSize = 120 | 300 | 600 | 1000;

const isRemote = (src: string) => /^https?:\/\//i.test(src);
const isLocalFile = (src: string) => src.startsWith('file://');

/**
 * URL of a cover. Covers stored on the server (local paths) go through the image endpoint,
 * which resizes them; remote URLs (catalog) and files on the device are used as they are.
 */
export function artworkUrl(src: string | null | undefined, size: ArtworkSize): string | null {
  if (!src) return null;
  if (isRemote(src) || isLocalFile(src)) return src;

  const base = apiBaseUrl(useSessionStore.getState().server);
  if (!base) return null;
  return `${base}/images/local?path=${encodeURIComponent(src)}&width=${size}`;
}

/**
 * expo-image source of a cover: the copy saved on the device for downloaded music (it works
 * without the server), the server image otherwise (authenticated).
 */
export function artworkSource(
  src: string | null | undefined,
  size: ArtworkSize,
): ImageSource | null {
  if (!src) return null;

  const offlineCopy = useDownloadsStore.getState().covers[src];
  if (offlineCopy) return { uri: offlineCopy };

  const uri = artworkUrl(src, size);
  if (!uri) return null;

  const token = useSessionStore.getState().token;
  const needsAuth = !isRemote(src) && !isLocalFile(src);
  return {
    uri,
    cacheKey: `${src}@${size}`,
    headers: needsAuth && token ? { Authorization: `Bearer ${token}` } : undefined,
  };
}

/** Animated cover of an album (`square_animated_artwork.mp4` in its folder) */
export function animatedArtworkSource(
  folder: string,
): { uri: string; headers?: Record<string, string> } | null {
  const base = apiBaseUrl(useSessionStore.getState().server);
  if (!base || !folder) return null;
  const token = useSessionStore.getState().token;
  return {
    uri: `${base}/images/animated-artwork?localPath=${encodeURIComponent(folder)}`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  };
}
