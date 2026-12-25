import { createServerClient } from '@seerial/api';
import type { BasicUser, DiscoveredServer } from '@seerial/domain';
import { isSameServer, rememberServer } from '@seerial/hooks';
import { useServerStore } from '@seerial/stores';
import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import { LoginLayout, ServerSelector, UserSelector } from '@/features/auth';
import TvButton from '@/features/auth/components/tv/tv-button';
import { hasFinishedDownloads, useDownloadsStore } from '@/features/downloads/catalog';
import type { SavedAccount } from '@/shared/accounts/saved-accounts';
import Loading from '@/shared/components/loading';

const PROFILES_TIMEOUT_MS = 5000;

/** The profiles a server shows in its login (only its public data: no session is needed). */
async function fetchPublicUsers(url: string): Promise<BasicUser[]> {
  try {
    const { data } = await createServerClient(url).get('/servers/public', {
      timeout: PROFILES_TIMEOUT_MS,
    });
    return (data?.data?.users as BasicUser[]) ?? [];
  } catch {
    return [];
  }
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { selectedServer, currentUser, serverOnline } = useServerStore(
    (s) => ({
      selectedServer: s.selectedServer,
      currentUser: s.currentUser,
      serverOnline: s.serverOnline,
    }),
    shallow,
  );

  // The profiles of the selected server: `null` until they are known
  const [users, setUsers] = useState<{ url: string; list: BasicUser[] } | null>(null);
  const hasDownloads = useDownloadsStore((state) => hasFinishedDownloads(state.catalog));

  const serverDown = serverOnline === false;
  // The session is kept while the server does not answer: the app goes back to it on its own
  const waitingForServer = !!selectedServer && !!currentUser && serverDown;
  const sessionReady = !!selectedServer && !!currentUser && !serverDown;

  useEffect(() => {
    if (sessionReady) navigate('/home');
  }, [sessionReady, navigate]);

  // Coming back to the login of a known server (another user, a session closed...): its profiles
  // are asked again, since only the list of servers had them
  const serverUrl = selectedServer?.url;
  const knownUsers = users?.url === serverUrl;
  useEffect(() => {
    if (!serverUrl || knownUsers || currentUser || serverDown) return;
    let cancelled = false;
    void fetchPublicUsers(serverUrl).then((list) => {
      if (!cancelled) setUsers({ url: serverUrl, list });
    });
    return () => {
      cancelled = true;
    };
  }, [serverUrl, knownUsers, currentUser, serverDown]);

  if (sessionReady) {
    return <Loading />;
  }

  const toDownloads = hasDownloads && (
    <div className="mt-[2dvh] flex justify-center">
      <TvButton
        focusKey="login-downloads"
        label={t('continueToDownloads')}
        icon={<Download size="2.4dvh" className="shrink-0" />}
        onPress={() => navigate('/downloads')}
      />
    </div>
  );

  const handleServerSelected = (server: DiscoveredServer) => {
    const store = useServerStore.getState();
    // The server of the waiting session answers again: the same session goes on
    if (store.currentUser && store.selectedServer?.url === server.url) {
      void store.recheckServer();
      return;
    }
    // The same server at another address: the session goes on there
    if (store.currentUser && store.selectedServer && isSameServer(server, store.selectedServer)) {
      handleServerRelocated(server);
      return;
    }
    // Another server: the session of the previous one stays among the saved accounts
    if (store.currentUser) store.clearAuth();
    const chosen = { name: server.name, url: server.url, ...(server.id ? { id: server.id } : {}) };
    rememberServer(chosen);
    setUsers({ url: server.url, list: server.users });
    store.setSelectedServer(chosen);
    void useServerStore.getState().initializeStatusChecks();
  };

  // The server of the waiting session answers at another address (e.g. through ZeroTier when away
  // from home): the session goes on there, it is the same server and the same token
  const handleServerRelocated = (server: DiscoveredServer) => {
    const store = useServerStore.getState();
    if (!store.currentUser) return;
    const moved = {
      name: server.name,
      url: server.url,
      ...(server.id ? { id: server.id } : {}),
    };
    rememberServer(moved);
    store.setSelectedServer(moved);
    void useServerStore.getState().initializeStatusChecks();
  };

  const handleResume = ({ user, token }: SavedAccount) => {
    const store = useServerStore.getState();
    // Clears the previous token: the saved one goes right after, before any request leaves
    store.setCurrentUser(user);
    localStorage.setItem('auth:token', token);
  };

  const showServers = !selectedServer || serverDown;
  const step = showServers ? 'servers' : `users:${selectedServer.url}`;

  return (
    <LoginLayout>
      <LazyMotion features={domAnimation}>
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={step}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="flex w-full justify-center"
          >
            {showServers ? (
              <ServerSelector
                onServerSelected={handleServerSelected}
                onServerRelocated={handleServerRelocated}
                reconnectServer={waitingForServer ? selectedServer : null}
                footer={toDownloads}
              />
            ) : (
              <UserSelector
                server={selectedServer}
                users={knownUsers && users ? users.list : null}
                onServerChange={() => {
                  setUsers(null);
                  useServerStore.getState().setSelectedServer(null);
                }}
                onLogin={useServerStore.getState().setCurrentUser}
                onResume={handleResume}
                footer={toDownloads}
              />
            )}
          </m.div>
        </AnimatePresence>
      </LazyMotion>
    </LoginLayout>
  );
}
