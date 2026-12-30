/**
 * Knows whether the server can be reached while there are downloads, and brings the app back up to
 * date when it returns.
 */
import { apiClient, seerialQueryClient, unwrapApiPayload } from '@seerial/api';
import { useServerStore } from '@seerial/stores';
import { bumpImageRevision } from '@/shared/images/image-revision';
import { getCatalog, hasFinishedDownloads, useDownloadsStore } from './catalog';
import { useConnectivityStore } from './connectivity-store';
import { applyWatch } from './local-api';
import { processQueue } from './queue';

const CHECK_MS = 10_000;
const PING_TIMEOUT_MS = 4000;
const FAILURES_FOR_OFFLINE = 2;

let failures = 0;

async function reachable(url: string): Promise<boolean> {
  try {
    // Any answer will do, also "not logged in"
    await fetch(`${url}/api/servers`, { signal: AbortSignal.timeout(PING_TIMEOUT_MS) });
    return true;
  } catch {
    return false;
  }
}

/** Sends the progress saved without connection, then takes what changed on other devices. */
async function syncWatchStates() {
  const userId = useServerStore.getState().currentUser?.id;
  if (!userId) return;

  for (const [videoId, local] of Object.entries(getCatalog().watch[userId] ?? {})) {
    const { timeWatched, watched } = local;
    try {
      if (local.dirty) {
        await apiClient.patch(
          '/watch-lists/watch-state',
          { videoId, timeWatched, watched },
          { seerialRemote: true },
        );
        useDownloadsStore
          .getState()
          .update((catalog) =>
            applyWatch(catalog, userId, [{ videoId, timeWatched, watched }], false),
          );
      }
    } catch (error) {
      console.warn('Could not send the progress', videoId, error);
    }
  }

  for (const entry of Object.values(getCatalog().entries)) {
    if (entry.kind === 'song' || getCatalog().watch[userId]?.[entry.id]?.dirty) continue;
    try {
      const response = await apiClient.get(`/videos/${entry.id}`, { seerialRemote: true });
      const video = unwrapApiPayload<{ watchLists?: Array<Record<string, never>> }>(response.data);
      const item = video?.watchLists?.find(
        (watch) => (watch as { userId?: string }).userId === userId,
      ) as { timeWatched: number; watched: boolean } | undefined;
      if (!item) continue;
      const change = { videoId: entry.id, timeWatched: item.timeWatched, watched: item.watched };
      useDownloadsStore
        .getState()
        .update((catalog) => applyWatch(catalog, userId, [change], false));
    } catch {
      return;
    }
  }
}

function backOnline() {
  void useServerStore.getState().initializeStatusChecks();
  void syncWatchStates()
    .catch(console.error)
    .finally(() => void seerialQueryClient.invalidateQueries());
  void processQueue();
}

function setOffline(offline: boolean) {
  if (useConnectivityStore.getState().offline === offline) return;
  useConnectivityStore.setState({ offline });
  // Without connection the images come from the downloads
  bumpImageRevision();
  if (!offline) backOnline();
}

export async function checkConnection(immediate = false) {
  const catalog = getCatalog();
  if (!hasFinishedDownloads(catalog)) {
    setOffline(false);
    return;
  }
  const url = useServerStore.getState().selectedServer?.url ?? catalog.lastServerUrl;
  const online = navigator.onLine && (!url || (await reachable(url)));
  failures = online ? 0 : failures + 1;
  if (online) {
    setOffline(false);
    // The startup check may have found it down before it ever counted as offline
    if (useServerStore.getState().serverOnline === false) {
      void useServerStore.getState().initializeStatusChecks();
    }
  } else if (immediate || failures >= FAILURES_FOR_OFFLINE) setOffline(true);
}

export async function startConnectivity() {
  await checkConnection(true);
  if (!useConnectivityStore.getState().offline) backOnline();

  window.setInterval(() => void checkConnection(), CHECK_MS);
  window.addEventListener('online', () => void checkConnection(true));
  window.addEventListener('offline', () => void checkConnection(true));
  // The startup check of the store found the server down
  useServerStore.subscribe((state, previous) => {
    if (state.serverOnline === false && previous.serverOnline !== false) {
      void checkConnection(true);
    }
    // Logged in (again): go on with what was waiting
    if (state.currentUser && state.currentUser.id !== previous.currentUser?.id) backOnline();
  });
}
