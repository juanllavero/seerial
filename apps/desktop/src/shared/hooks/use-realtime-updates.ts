import { seerialQueryClient } from '@seerial/api';
import { setWebSocketUrlResolver, useServerStore, useWebSocketStore } from '@seerial/stores';
import { useEffect } from 'react';
import { bumpImageRevision } from '@/shared/images/image-revision';

const FIRST_RETRY_MS = 1_000;
const MAX_RETRY_MS = 30_000;

// The page of the app is not served by the server: its socket is at the selected one
setWebSocketUrlResolver(() => {
  const serverUrl = useServerStore.getState().selectedServer?.url;
  if (!serverUrl) return null;
  return `${serverUrl.replace(/\/+$/, '').replace(/^http/i, 'ws')}/api`;
});

/** Keeps the app connected to the notifications of the server while there is a session. */
export function useRealtimeUpdates(): void {
  const serverUrl = useServerStore((state) => state.selectedServer?.url);
  const userId = useServerStore((state) => state.currentUser?.id);

  useEffect(() => {
    if (!serverUrl || !userId) return;

    let disposed = false;
    let timer: number | undefined;
    let delay = FIRST_RETRY_MS;
    let hasConnected = false;

    const connect = async () => {
      window.clearTimeout(timer);
      timer = undefined;
      try {
        await useWebSocketStore.getState().connectWS();
        if (disposed) return;
        delay = FIRST_RETRY_MS;
        if (hasConnected) {
          // Whatever changed while disconnected was not notified
          void seerialQueryClient.invalidateQueries();
          bumpImageRevision();
        }
        hasConnected = true;
      } catch {
        if (!disposed) retryLater();
      }
    };

    const retryLater = () => {
      if (timer !== undefined) return;
      timer = window.setTimeout(() => void connect(), delay);
      delay = Math.min(delay * 2, MAX_RETRY_MS);
    };

    const unsubscribe = useWebSocketStore.subscribe((state, previous) => {
      if (previous.wsConnected && !state.wsConnected) retryLater();
      if (state.imagesChangedAt !== previous.imagesChangedAt) bumpImageRevision();
      // Nothing reads the queue here, and the connection lasts as long as the app
      if (state.messageQueue.length > 0) state.clearMessageQueue();
    });

    void connect();

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      unsubscribe();
      useWebSocketStore.getState().disconnectWS();
    };
  }, [serverUrl, userId]);
}
