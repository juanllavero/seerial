import { useServerStore } from '@seerial/stores';
import { downloadedVideo, getCatalog } from './catalog';
import { useConnectivityStore } from './connectivity-store';
import type { LocalUser } from './local-api';

/** The downloads screen and everything reached from it. */
export const isDownloadsPath = (pathname: string) => pathname.startsWith('/downloads');

/** Video of a player route, other than the one of loose files. */
export function playerVideoId(pathname: string): string | undefined {
  const id = /^\/video-player\/([^/]+)$/.exec(pathname)?.[1];
  return id === 'file' ? undefined : id;
}

/** The screen at `pathname` must be filled from the downloads. */
export function isLocalScreen(pathname: string): boolean {
  if (useConnectivityStore.getState().offline || isDownloadsPath(pathname)) return true;
  const videoId = playerVideoId(pathname);
  return !!videoId && !!downloadedVideo(videoId);
}

export function localUser(): LocalUser {
  const sessionUserId = useServerStore.getState().currentUser?.id;
  return { sessionUserId, userId: sessionUserId ?? getCatalog().lastUserId };
}
