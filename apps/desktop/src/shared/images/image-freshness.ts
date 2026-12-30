import { useServerStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { useEffect } from 'react';
import { getCatalog } from '@/features/downloads/catalog';
import { refreshDownloadedImage } from '@/features/downloads/images';
import { bumpImageRevision } from './image-revision';

const CHECK_AGAIN_AFTER_MS = 5 * 60_000;
/** Several images of a title are usually replaced together. */
const BUMP_DELAY_MS = 500;

const checkedAt = new Map<string, number>();
let bumpTimer: number | undefined;

/**
 * An image shown again after a while is checked with the server, behind. The webview shows the one
 * it has in memory, for as long as the app is open, without asking for it.
 */
export function useFreshImage(src: string | null | undefined): void {
  useEffect(() => {
    if (!src?.includes('seerial-img')) return;

    const last = checkedAt.get(src);
    if (last !== undefined && Date.now() - last < CHECK_AGAIN_AFTER_MS) return;
    checkedAt.set(src, Date.now());
    // The first time, the request of the image itself checks it
    if (last === undefined) return;
    invoke('check_image', { query: src.slice(src.indexOf('?') + 1) }).catch(console.error);
  }, [src]);
}

/** The server had another image: what is on screen is asked for again. */
void listen<string>('image-changed', ({ payload }) => {
  window.clearTimeout(bumpTimer);
  bumpTimer = window.setTimeout(bumpImageRevision, BUMP_DELAY_MS);

  const path = new URLSearchParams(payload).get('path');
  const serverUrl = useServerStore.getState().selectedServer?.url;
  if (path && serverUrl) {
    refreshDownloadedImage(path, serverUrl, getCatalog().images).catch(console.error);
  }
}).catch(console.error);
