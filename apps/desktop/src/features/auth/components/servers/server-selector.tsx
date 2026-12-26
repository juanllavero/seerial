import {
  doesFocusableExist,
  getCurrentFocusKey,
  setFocus,
} from '@noriginmedia/norigin-spatial-navigation';
import type { DiscoveredServer, PersistedServer } from '@seerial/domain';
import { findServerElsewhere, useServerDiscovery } from '@seerial/hooks';
import { invoke } from '@tauri-apps/api/core';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Spinner from '../tv/spinner';
import { useInitialFocus } from '../tv/use-initial-focus';
import AddServerForm from './add-server-form';
import ReconnectBanner from './reconnect-banner';
import ServerCard, { AddServerCard, extractHostname } from './server-card';

interface ServerSelectorProps {
  onServerSelected: (server: DiscoveredServer) => void;
  /** The server of the waiting session answers at another of its addresses. */
  onServerRelocated?: (server: DiscoveredServer) => void;
  /** The server of a session that lost the connection: the app goes back to it when it answers. */
  reconnectServer?: PersistedServer | null;
  /** Under the row (e.g. the way to the downloads). */
  footer?: React.ReactNode;
}

/** Hosts of the local network that listen on the server port (looked for by the app itself) */
const scanNetwork = (port: number) => invoke<string[]>('discover_servers', { port });

const ADD_FOCUS_KEY = 'login-server-add';
const serverFocusKey = (server: DiscoveredServer) => `login-server-${server.key}`;

const STATUS_ORDER: Record<DiscoveredServer['status'], number> = {
  online: 0,
  checking: 1,
  offline: 2,
};

function ServerSelector({
  onServerSelected,
  onServerRelocated,
  reconnectServer,
  footer,
}: ServerSelectorProps) {
  const { t } = useTranslation();
  const { servers, addServer } = useServerDiscovery(scanNetwork);
  const [adding, setAdding] = useState(false);

  // One tile per server (the same one can be found by its address and by the network search),
  // available first and in the order of discovery otherwise (stable sort)
  const unique = new Map<string, DiscoveredServer>();
  for (const server of servers) {
    const known = unique.get(server.key);
    if (!known || STATUS_ORDER[server.status] < STATUS_ORDER[known.status]) {
      unique.set(server.key, server);
    }
  }
  // Same server, another address: no need to wait for the old one
  const relocated = reconnectServer ? findServerElsewhere(servers, reconnectServer) : undefined;
  const relocatedUrl = relocated?.url;
  const relocate = useEffectEvent(() => {
    if (relocated) onServerRelocated?.(relocated);
  });
  useEffect(() => {
    if (relocatedUrl) relocate();
  }, [relocatedUrl]);

  const sorted = [...unique.values()].sort(
    (a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status],
  );

  if (adding) {
    return (
      <AddServerForm
        onAdd={addServer}
        onClose={() => {
          setAdding(false);
          window.requestAnimationFrame(() => setFocus(ADD_FOCUS_KEY));
        }}
      />
    );
  }

  return (
    <ServerList
      servers={sorted}
      reconnectServer={reconnectServer}
      footer={footer}
      onServerSelected={onServerSelected}
      onAdd={() => setAdding(true)}
      title={t('loginChooseServer')}
    />
  );
}

function ServerList({
  servers,
  reconnectServer,
  footer,
  title,
  onServerSelected,
  onAdd,
}: {
  servers: DiscoveredServer[];
  reconnectServer?: PersistedServer | null;
  footer?: React.ReactNode;
  title: string;
  onServerSelected: (server: DiscoveredServer) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const searching = servers.length === 0 || servers.every((s) => s.status === 'checking');

  useInitialFocus(ADD_FOCUS_KEY);

  // While the user has not moved, the focus goes to the first server that shows up
  const movedRef = useRef(false);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.startsWith('Arrow')) movedRef.current = true;
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
  const firstOnline = servers.find((server) => server.status === 'online');
  const firstOnlineKey = firstOnline ? serverFocusKey(firstOnline) : null;
  useEffect(() => {
    if (!firstOnlineKey) return;
    // Waits for the tile to register in the navigation
    const frame = window.requestAnimationFrame(() => {
      const current = getCurrentFocusKey();
      // Also when the focus was lost (its tile changed of key) or is still on "add server"
      const lost = !current || !doesFocusableExist(current) || current === ADD_FOCUS_KEY;
      if (!movedRef.current || lost) setFocus(firstOnlineKey);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [firstOnlineKey]);

  const reconnectName = reconnectServer
    ? reconnectServer.name === reconnectServer.url
      ? extractHostname(reconnectServer.url)
      : reconnectServer.name
    : '';

  return (
    <div className="flex w-full flex-col items-center">
      {reconnectServer && (
        <div className="mb-[4dvh] flex w-full justify-center">
          <ReconnectBanner serverName={reconnectName} />
        </div>
      )}

      <div className="text-center text-[5.6dvh] leading-tight font-bold tracking-tight text-white">
        {title}
      </div>
      <div className="mt-[1.2dvh] flex h-[3dvh] items-center justify-center gap-[1.2dvh] text-[2dvh] text-white/50">
        {searching ? <Spinner size="2dvh" /> : null}
        <div>{searching ? t('loginSearching') : t('loginChooseServerHint')}</div>
      </div>

      {/* Vertical padding: the focused tile grows and shows its hint below */}
      <div className="login-row -mx-[5dvw] mt-[1dvh] flex w-dvw justify-center-safe gap-[3.2dvh] overflow-x-auto px-[8dvw] pt-[4dvh] pb-[11dvh]">
        {servers.map((server) => (
          <div
            key={server.key}
            className="animate-in fade-in zoom-in-95 shrink-0 duration-300 ease-out"
          >
            <ServerCard
              focusKey={serverFocusKey(server)}
              server={server}
              reconnecting={!!reconnectServer && server.url === reconnectServer.url}
              onSelect={onServerSelected}
            />
          </div>
        ))}
        <AddServerCard focusKey={ADD_FOCUS_KEY} onSelect={onAdd} />
      </div>

      {footer}
    </div>
  );
}

export default ServerSelector;
