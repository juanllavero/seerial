import { getAuthToken } from '@seerial/api';
import { invoke } from '@tauri-apps/api/core';
import { patiently } from './rate-limit';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/';
/** Fields of the metadata that paint the interface. Background videos and music never. */
const IMAGE_FIELD = /^(coverSrc|logoSrc|backgroundSrc|imgSrc|posterSrc|profileImage|images)$/;
const PARALLEL = 4;

/** Every image address of a piece of metadata, with the field it comes from. */
export function collectImages(value: unknown, found = new Map<string, string>(), field = '') {
  if (typeof value === 'string') {
    // A background field may hold a video
    if (IMAGE_FIELD.test(field) && value && !/\.(mp4|webm|mkv|mp3|m4a|flac)$/i.test(value)) {
      found.set(value, field);
    }
  } else if (Array.isArray(value)) {
    for (const item of value) collectImages(item, found, field);
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) collectImages(item, found, key);
  }
  return found;
}

function address(url: string, field: string, serverUrl: string) {
  if (url.startsWith(TMDB_IMAGE_BASE)) {
    // Posters and faces are never shown bigger than this
    const size = /cover|profile|poster/i.test(field) ? 'w500' : 'original';
    const rest = url.slice(TMDB_IMAGE_BASE.length);
    return { url: `${TMDB_IMAGE_BASE}${size}${rest.slice(rest.indexOf('/'))}`, token: null };
  }
  if (url.startsWith('http')) return { url, token: null };
  // Assets bundled with the app
  if (url.startsWith('/img/')) return null;
  return {
    url: `${serverUrl}/api/images/local?path=${encodeURIComponent(url)}`,
    token: getAuthToken() ?? null,
  };
}

/** A server image that has been replaced: its copy, if it is kept with a download, is too. */
export async function refreshDownloadedImage(
  url: string,
  serverUrl: string,
  known: Record<string, string>,
): Promise<void> {
  const target = known[url] ? address(url, '', serverUrl) : null;
  if (target) await patiently(() => invoke('downloads_image', { ...target, replace: true }));
}

/** Copies the missing images and returns the local name of each. A failed one is left out. */
export async function downloadImages(
  records: unknown,
  serverUrl: string,
  known: Record<string, string>,
): Promise<Record<string, string>> {
  const pending = [...collectImages(records)].filter(([url]) => !known[url]);
  const names: Record<string, string> = {};

  const worker = async (): Promise<void> => {
    const next = pending.pop();
    if (!next) return;
    const [original, field] = next;
    const target = address(original, field, serverUrl);
    if (target) {
      try {
        names[original] = await patiently(() => invoke<string>('downloads_image', target));
      } catch (error) {
        console.warn('Could not keep the image', original, error);
      }
    }
    return worker();
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return names;
}
