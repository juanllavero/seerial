import { createServerClient } from '@seerial/api';
import type { BasicUser } from '@seerial/domain';
import { RECONNECT_INTERVAL_MS, useServerStore } from '@seerial/stores';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { LoginLayout, UserSelector } from '@/features/auth';
import { LOCAL_SERVER } from '@/shared/lib/constants';
import Loading from '@/shared/ui/loading';

const PROBE_TIMEOUT_MS = 5000;

function ServerUnavailable({ nextAttemptAt }: { nextAttemptAt: number | null }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, []);
  const seconds = nextAttemptAt === null ? 0 : Math.max(0, Math.ceil((nextAttemptAt - now) / 1000));

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-2 p-8 text-center">
      <h2 className="text-xl font-semibold">{t('serverError')}</h2>
      <div className="text-muted-foreground text-sm">
        {seconds ? t('serverReconnectIn', { seconds }) : t('serverReconnecting')}
      </div>
    </div>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { selectedServer, currentUser, setSelectedServer, setCurrentUser } = useServerStore(
    (s) => ({
      selectedServer: s.selectedServer,
      currentUser: s.currentUser,
      setSelectedServer: s.setSelectedServer,
      setCurrentUser: s.setCurrentUser,
    }),
    shallow,
  );

  const [discoveredUsers, setDiscoveredUsers] = useState<BasicUser[]>([]);

  // Redirect immediately if session is fully restored
  useEffect(() => {
    if (selectedServer && currentUser) {
      navigate('/home');
    }
  }, [selectedServer, currentUser, navigate]);

  const [isCheckingServer, setIsCheckingServer] = useState(true);
  const [serverAvailable, setServerAvailable] = useState(false);
  const [nextAttemptAt, setNextAttemptAt] = useState<number | null>(null);

  // Until the server answers it is asked again every few seconds: the login shows up by itself
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const probeLocalServer = async () => {
      try {
        const client = createServerClient(LOCAL_SERVER.url);
        const response = await client.get('/users/public', { timeout: PROBE_TIMEOUT_MS });
        if (cancelled) return;
        setDiscoveredUsers((response?.data?.data as BasicUser[]) ?? []);
        setServerAvailable(true);
        setNextAttemptAt(null);
        setSelectedServer(LOCAL_SERVER);
      } catch {
        if (cancelled) return;
        setDiscoveredUsers([]);
        setServerAvailable(false);
        setNextAttemptAt(Date.now() + RECONNECT_INTERVAL_MS);
        timer = setTimeout(() => void probeLocalServer(), RECONNECT_INTERVAL_MS);
      } finally {
        if (!cancelled) setIsCheckingServer(false);
      }
    };

    void probeLocalServer();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [setSelectedServer]);

  if ((selectedServer && currentUser) || isCheckingServer) {
    return <Loading />;
  }

  if (!selectedServer || !serverAvailable) {
    return <ServerUnavailable nextAttemptAt={nextAttemptAt} />;
  }

  // ── select/login user ──────────────────────────────────────────────
  return (
    <LoginLayout>
      <UserSelector
        server={selectedServer}
        users={discoveredUsers}
        onServerChange={() => {
          setSelectedServer(null);
          setDiscoveredUsers([]);
        }}
        onLogin={setCurrentUser}
      />
    </LoginLayout>
  );
}
