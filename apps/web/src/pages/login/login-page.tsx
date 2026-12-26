import { createServerClient } from '@seerial/api';
import type { BasicUser } from '@seerial/domain';
import { RECONNECT_INTERVAL_MS, useServerStore } from '@seerial/stores';
import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { LoginLayout, UserSelector } from '@/features/auth';
import { LoginSpinner } from '@/features/auth/components/ui/login-button';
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
    <LoginLayout>
      <div className="flex w-full max-w-xl items-center gap-5 rounded-3xl bg-amber-400/[0.08] px-6 py-5 ring-1 ring-amber-300/25">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-amber-200">
          <WifiOff size={26} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-semibold text-white">{t('serverError')}</div>
          <div className="mt-1 flex items-center gap-2 text-sm text-white/60">
            {seconds ? null : <LoginSpinner size="0.9rem" />}
            <div>{seconds ? t('serverReconnectIn', { seconds }) : t('serverReconnecting')}</div>
          </div>
        </div>
      </div>
    </LoginLayout>
  );
}

/** The name the server gives itself, for the login (the page is always served by it). */
async function fetchServerName(): Promise<string | null> {
  try {
    const { data } = await createServerClient(LOCAL_SERVER.url).get('/servers/public', {
      timeout: PROBE_TIMEOUT_MS,
    });
    return typeof data?.data?.name === 'string' ? data.data.name : null;
  } catch {
    return null;
  }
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
  const [serverName, setServerName] = useState<string | null>(null);

  // Until the server answers it is asked again every few seconds: the login shows up by itself
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const probeLocalServer = async () => {
      try {
        const client = createServerClient(LOCAL_SERVER.url);
        const [response, name] = await Promise.all([
          client.get('/users/public', { timeout: PROBE_TIMEOUT_MS }),
          fetchServerName(),
        ]);
        if (cancelled) return;
        setServerName(name);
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
        server={{ ...selectedServer, name: serverName ?? window.location.host }}
        users={discoveredUsers}
        onLogin={setCurrentUser}
      />
    </LoginLayout>
  );
}
