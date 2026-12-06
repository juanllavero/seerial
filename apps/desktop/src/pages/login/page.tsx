import type { BasicUser, DiscoveredServer } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import { LoginLayout, ServerSelector, UserSelector } from '@/features/auth';
import { hasFinishedDownloads, useDownloadsStore } from '@/features/downloads/catalog';
import Loading from '@/shared/components/loading';
import { NavigationButton } from '@/shared/components/navigation';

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
  const { t } = useTranslation();
  const hasDownloads = useDownloadsStore((state) => hasFinishedDownloads(state.catalog));
  const toDownloads = hasDownloads && (
    <div className="mt-8 flex justify-center">
      <NavigationButton text={t('continueToDownloads')} onClick={() => navigate('/downloads')} />
    </div>
  );

  // Redirect immediately if session is fully restored
  useEffect(() => {
    if (selectedServer && currentUser) {
      navigate('/home');
    }
  }, [selectedServer, currentUser, navigate]);

  if (selectedServer && currentUser) {
    return <Loading />;
  }

  // ── Step 1: select server ──────────────────────────────────────────────────
  if (!selectedServer) {
    const handleServerSelected = (server: DiscoveredServer) => {
      setSelectedServer({ name: server.name, url: server.url });
      setDiscoveredUsers(server.users);
    };

    return (
      <LoginLayout>
        <ServerSelector onServerSelected={handleServerSelected} />
        {toDownloads}
      </LoginLayout>
    );
  }

  // ── Step 2: select/login user ──────────────────────────────────────────────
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
      {toDownloads}
    </LoginLayout>
  );
}
