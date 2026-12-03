import {
  setApiBaseUrl,
  setAuthTokenResolver,
  setTokenRefreshHandler,
  setUnauthorizedHandler,
} from '@seerial/api';
import { useSessionStore } from './session-store';

let configured = false;

/**
 * Connects the shared API client (@seerial/api) to the mobile session: base URL of the selected
 * server, Bearer token from the Keychain, renewed tokens and expired sessions.
 */
export function setupApiClient(): void {
  if (configured) return;
  configured = true;

  setAuthTokenResolver(() => useSessionStore.getState().token);
  setTokenRefreshHandler((token) => useSessionStore.getState().updateToken(token));
  setUnauthorizedHandler(() => {
    if (useSessionStore.getState().token) useSessionStore.getState().signOut();
  });

  const applyServer = (url: string | undefined) => {
    if (url) setApiBaseUrl(url.replace(/\/+$/, ''));
  };

  applyServer(useSessionStore.getState().server?.url);
  useSessionStore.subscribe((state, previous) => {
    if (state.server?.url !== previous.server?.url) applyServer(state.server?.url);
  });
}
