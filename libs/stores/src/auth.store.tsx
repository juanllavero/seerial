import {
  API,
  api,
  apiClient,
  createServerClient,
  seerialQueryClient,
  setApiBaseUrl,
} from '@seerial/api';
import type { BasicUser, PersistedServer } from '@seerial/domain';
import { createWithEqualityFn } from 'zustand/traditional';

// ============================================================================
// Storage helpers
// ============================================================================

const KEYS = {
  SERVER: 'auth:server',
  USER: 'auth:user',
} as const;

function load<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function save(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

function remove(key: string) {
  localStorage.removeItem(key);
}

// ============================================================================
// Store interface
// ============================================================================

interface AuthState {
  // ── Server ────────────────────────────────────────────────────────────────
  selectedServer: PersistedServer | null;
  setSelectedServer: (server: PersistedServer | null) => void;
  serverOnline: boolean | null;
  serverCheckError: string | null;

  // ── User ──────────────────────────────────────────────────────────────────
  currentUser: BasicUser | null;
  setCurrentUser: (user: BasicUser | null) => void;
  /** Clears the user session locally without calling the logout endpoint. Use when the session is already invalid (e.g. 401 from server). */
  clearAuth: () => void;

  // ── API Key (used elsewhere in the app) ───────────────────────────────────
  apiKeyStatus: boolean;
  gettingApiKeyStatus: boolean;
  /** Saves the TMDB token; resolves to whether TMDB accepted it */
  setApiKey: (apiKey: string) => Promise<boolean>;

  // ── Initialization ────────────────────────────────────────────────────────
  initializeStatusChecks: () => Promise<void>;
  gettingServerStatus: boolean;
}

/** What the server answers about itself and its TMDB token */
async function checkServer(url: string, hasSession: boolean): Promise<Partial<AuthState>> {
  const reachable = {
    serverOnline: true,
    serverCheckError: null,
    gettingServerStatus: false,
    gettingApiKeyStatus: false,
  };
  try {
    // /servers needs a session: with a user, go through the authenticated client
    // (it already points at the selected server); a bare client is enough to know it is up.
    const client = hasSession ? apiClient : createServerClient(url);
    // Try to reach the /servers endpoint for a quick check
    const response = await client.get('/servers');
    return { ...reachable, apiKeyStatus: response.data?.data?.status === 'VALID_API_KEY' };
  } catch (error) {
    // Any HTTP answer (e.g. 401 before logging in) means the server is reachable
    const httpStatus = (error as { response?: { status?: number } })?.response?.status;
    if (httpStatus === 401 || httpStatus === 403) return reachable;
    return {
      serverOnline: false,
      serverCheckError: error instanceof Error ? error.message : 'Server unreachable',
      apiKeyStatus: false,
      gettingServerStatus: false,
    };
  }
}

// ============================================================================
// Store
// ============================================================================

const persistedServer = load<PersistedServer>(KEYS.SERVER);
const persistedUser = load<BasicUser>(KEYS.USER);

// Point axios at the persisted server immediately (before any component mounts)
if (persistedServer?.url) {
  setApiBaseUrl(persistedServer.url);
}

export const useServerStore = createWithEqualityFn<AuthState>((set) => ({
  selectedServer: persistedServer,
  currentUser: persistedUser,
  serverOnline: null,
  serverCheckError: null,
  apiKeyStatus: false,
  gettingApiKeyStatus: false,
  gettingServerStatus: false,

  setSelectedServer: (server) => {
    if (server) {
      save(KEYS.SERVER, server);
      setApiBaseUrl(server.url);
    } else {
      remove(KEYS.SERVER);
    }
    // The previous server's status says nothing about the new one: check again
    set({ selectedServer: server, serverOnline: null, serverCheckError: null });
  },

  setCurrentUser: (user) => {
    // Another person is (or is no longer) using the app: nothing cached for the previous user may
    // survive, neither the query cache (libraries, content...) nor a refreshed token kept in
    // localStorage, which takes precedence over the cookie of the new login.
    seerialQueryClient.clear();
    try {
      localStorage.removeItem('auth:token');
    } catch {
      /* ignore */
    }

    if (user) {
      save(KEYS.USER, user);
    } else {
      remove(KEYS.USER);
      void api.post<unknown>(API.users.logout).catch(() => undefined);
    }
    set({ currentUser: user });
    // The status check done at startup had no session: repeat it now that there is one
    if (user) void useServerStore.getState().initializeStatusChecks();
  },

  clearAuth: () => {
    seerialQueryClient.clear();
    remove(KEYS.USER);
    // Clear token cookie and any localStorage token fallback
    try {
      localStorage.removeItem('auth:token');
    } catch {
      /* ignore */
    }
    try {
      // biome-ignore lint/suspicious/noDocumentCookie: cookie utility
      document.cookie = 'token=; path=/; max-age=0; samesite=strict';
    } catch {
      /* ignore */
    }
    set({ currentUser: null });
  },

  setApiKey: async (apiKey) => {
    // No global loading flag here: it would unmount the form and lose its error message
    try {
      // `api.post` already unwraps the response envelope
      const response = await api.post<{ status?: string }>(API.configuration.apiKey, {
        apiKey: apiKey.trim(),
      });
      const valid = response?.status === 'VALID_API_KEY';
      set({ apiKeyStatus: valid });
      return valid;
    } catch {
      set({ apiKeyStatus: false });
      return false;
    }
  },

  initializeStatusChecks: async () => {
    set({ gettingServerStatus: true });

    // Get current state to access selectedServer
    const state = useServerStore.getState();

    // Check server status if a server is persisted
    if (state.selectedServer) {
      set(await checkServer(state.selectedServer.url, !!state.currentUser));
    }
  },
}));
