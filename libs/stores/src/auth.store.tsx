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
  /**
   * Asks the selected server again without showing a loading state. Used by the reconnection
   * loop: the screens keep what they show until the answer changes.
   */
  recheckServer: () => Promise<boolean>;
  /** When the next automatic attempt to reach the server is made (ms since epoch), or null. */
  nextReconnectAt: number | null;
}

/** An unreachable host can take more than a minute to fail: the check gives up before. */
const CHECK_TIMEOUT_MS = 5000;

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
    const response = await client.get('/servers', { timeout: CHECK_TIMEOUT_MS });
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
  nextReconnectAt: null,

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
    } else {
      set({ gettingServerStatus: false });
    }
  },

  recheckServer: async () => {
    const { selectedServer, currentUser } = useServerStore.getState();
    if (!selectedServer) return false;
    const result = await checkServer(selectedServer.url, !!currentUser);
    // Another server was chosen meanwhile: this answer is not about it
    if (useServerStore.getState().selectedServer?.url !== selectedServer.url) return false;
    const { gettingServerStatus: _, ...rest } = result;
    set(rest);
    return result.serverOnline === true;
  },
}));

// ============================================================================
// Reconnection
// ============================================================================

export const RECONNECT_INTERVAL_MS = 5000;

let reconnectionStarted = false;

/**
 * While the selected server cannot be reached, asks it again every few seconds. The session is
 * kept, so when it answers the app goes on by itself and the data on screen is fetched again.
 * Call it once at startup.
 */
export function startServerReconnection(intervalMs = RECONNECT_INTERVAL_MS): void {
  if (reconnectionStarted) return;
  reconnectionStarted = true;

  let timer: ReturnType<typeof setTimeout> | null = null;
  let checking = false;

  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    if (useServerStore.getState().nextReconnectAt !== null) {
      useServerStore.setState({ nextReconnectAt: null });
    }
  };

  const schedule = () => {
    if (timer) clearTimeout(timer);
    // The timer goes first: the state change below runs `sync`, which must find it
    timer = setTimeout(() => {
      timer = null;
      checking = true;
      void useServerStore
        .getState()
        .recheckServer()
        .finally(() => {
          checking = false;
          const { serverOnline, selectedServer } = useServerStore.getState();
          if (serverOnline === false && selectedServer) schedule();
          else stop();
        });
    }, intervalMs);
    useServerStore.setState({ nextReconnectAt: Date.now() + intervalMs });
  };

  const sync = (state: AuthState) => {
    const down = state.serverOnline === false && !!state.selectedServer;
    if (!down) stop();
    else if (!timer && !checking) schedule();
  };

  useServerStore.subscribe((state, previous) => {
    sync(state);
    // Back after being unreachable: what failed meanwhile is asked again
    if (state.serverOnline === true && previous.serverOnline === false) {
      void seerialQueryClient.invalidateQueries();
    }
  });
  sync(useServerStore.getState());
}
