import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { kv } from '@/shared/storage/kv';

const TOKEN_KEY = 'seerial.session.token';
const SERVER_KEY = 'seerial.session.server';
const USER_KEY = 'seerial.session.user';

export interface SessionServer {
  /** Base URL without `/api`, e.g. http://192.168.1.10:34200 */
  url: string;
  name: string;
}

export interface SessionUser {
  id: string;
  username: string;
  type: string;
  avatar?: string | null;
  allowDownloads?: boolean;
}

interface SessionState {
  server: SessionServer | null;
  user: SessionUser | null;
  token: string | null;
  signIn: (server: SessionServer, user: SessionUser, token: string) => void;
  updateToken: (token: string) => void;
  signOut: () => void;
}

function readToken(): string | null {
  try {
    return SecureStore.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token) SecureStore.setItem(TOKEN_KEY, token);
    else void SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // The session simply will not survive a restart
  }
}

/** Server and user the app is signed in to. The token lives in the Keychain. */
export const useSessionStore = create<SessionState>((set) => ({
  server: kv.getJson<SessionServer | null>(SERVER_KEY, null),
  user: kv.getJson<SessionUser | null>(USER_KEY, null),
  token: readToken(),

  signIn: (server, user, token) => {
    kv.setJson(SERVER_KEY, server);
    kv.setJson(USER_KEY, user);
    writeToken(token);
    set({ server, user, token });
  },

  updateToken: (token) => {
    writeToken(token);
    set({ token });
  },

  // The server is kept, so signing in again only asks for the user
  signOut: () => {
    kv.setJson(USER_KEY, null);
    writeToken(null);
    set({ user: null, token: null });
  },
}));

export const isSignedIn = (state: SessionState) => !!state.server && !!state.token && !!state.user;

export function apiBaseUrl(server: SessionServer | null): string {
  return server ? `${server.url.replace(/\/+$/, '')}/api` : '';
}
