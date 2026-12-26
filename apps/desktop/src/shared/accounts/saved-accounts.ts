import type { BasicUser, PersistedServer } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { flushSharedStorage } from '@/shared/storage/shared-storage';

/** A session that can be resumed. The password is never stored, only the token of the server. */
export interface SavedAccount {
  server: PersistedServer;
  user: BasicUser;
  token: string;
}

const ACCOUNTS_KEY = 'auth:accounts';
const TOKEN_KEY = 'auth:token';

export const getAccountId = ({ server, user }: Pick<SavedAccount, 'server' | 'user'>): string =>
  `${server.url}|${user.id}`;

export function getSavedAccounts(): SavedAccount[] {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? '[]') as SavedAccount[];
  } catch {
    return [];
  }
}

function setSavedAccounts(accounts: SavedAccount[]): void {
  const value = JSON.stringify(accounts);
  if (value !== localStorage.getItem(ACCOUNTS_KEY)) localStorage.setItem(ACCOUNTS_KEY, value);
}

/**
 * The token of the session is kept on its own key, which a login interrupted halfway (or an older
 * version) may have left empty while the server and user are there. The saved account of that
 * same server and user still has it: without it the app would ask for the password again.
 */
export function restoreSessionToken(): void {
  const { selectedServer: server, currentUser: user } = useServerStore.getState();
  if (!server || !user || localStorage.getItem(TOKEN_KEY)) return;
  const id = getAccountId({ server, user });
  const saved = getSavedAccounts().find((account) => getAccountId(account) === id);
  if (saved?.token) localStorage.setItem(TOKEN_KEY, saved.token);
}

/** The saved session of a server, to resume it without asking for the password. */
export function findSavedAccount(serverUrl: string, userId: string): SavedAccount | undefined {
  return getSavedAccounts().find(
    (account) => account.server.url === serverUrl && account.user.id === userId,
  );
}

export function rememberCurrentAccount(): void {
  const { selectedServer: server, currentUser: user } = useServerStore.getState();
  const token = localStorage.getItem(TOKEN_KEY);
  if (!server || !user || !token) return;

  const account = { server, user, token };
  const accounts = getSavedAccounts();
  const index = accounts.findIndex((saved) => getAccountId(saved) === getAccountId(account));
  if (index === -1) accounts.push(account);
  else accounts[index] = account;
  setSavedAccounts(accounts);
}

export function forgetAccount(id: string): void {
  setSavedAccounts(getSavedAccounts().filter((account) => getAccountId(account) !== id));
}

/** Starts the app again, so nothing of the previous session stays on screen or in memory. */
async function restart(path: '/home' | '/login'): Promise<void> {
  await flushSharedStorage();
  window.location.replace(path);
}

export function switchToAccount({ server, user, token }: SavedAccount): Promise<void> {
  rememberCurrentAccount();
  const store = useServerStore.getState();
  store.clearAuth();
  store.setSelectedServer(server);
  store.setCurrentUser(user);
  localStorage.setItem(TOKEN_KEY, token);
  return restart('/home');
}

/** Back to the login of the current server. The session left stays in the saved accounts. */
export function signInWithAnotherUser(): Promise<void> {
  rememberCurrentAccount();
  useServerStore.getState().clearAuth();
  return restart('/login');
}

/** Back to the list of servers, where another one can be added. */
export function signInToAnotherServer(): Promise<void> {
  rememberCurrentAccount();
  const store = useServerStore.getState();
  store.clearAuth();
  store.setSelectedServer(null);
  return restart('/login');
}
