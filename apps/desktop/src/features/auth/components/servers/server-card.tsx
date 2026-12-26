import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { DiscoveredServer } from '@seerial/domain';
import { Plus, Server, WifiOff } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import Spinner from '../tv/spinner';
import UserAvatar from '../users/user-avatar';

interface ServerCardProps {
  focusKey: string;
  server: DiscoveredServer;
  /** The server of the session waiting for the connection to come back. */
  reconnecting?: boolean;
  onSelect: (server: DiscoveredServer) => void;
}

const TILE =
  'relative flex h-[36dvh] w-[30dvh] shrink-0 flex-col rounded-[3dvh] p-[2.6dvh] text-left transition-[transform,background-color,box-shadow,opacity] duration-200 ease-out';

function focusRing(focused: boolean) {
  return focused
    ? 'scale-[1.07] bg-white/[0.16] ring-[0.4dvh] ring-white shadow-[0_2.5dvh_6dvh_rgba(0,0,0,0.55)]'
    : 'bg-white/[0.06] ring-1 ring-white/10';
}

/** Keeps the focused tile in view when the row is wider than the screen. */
function reveal(element: HTMLElement | null) {
  element?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
}

export function extractHostname(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
  } catch {
    return url;
  }
}

function ServerCard({ focusKey, server, reconnecting = false, onSelect }: ServerCardProps) {
  const { t } = useTranslation();
  const isChecking = server.status === 'checking';
  const isOffline = server.status === 'offline';
  const canSelect = !isChecking && !isOffline;
  const select = () => {
    if (canSelect) onSelect(server);
  };

  const { ref, focused, focusSelf } = useFocusable<object, HTMLButtonElement>({
    focusKey,
    onEnterPress: select,
    onFocus: () => reveal(ref.current),
  });

  const host = extractHostname(server.url);
  const name = server.name === server.url ? host : server.name;

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      aria-disabled={!canSelect || undefined}
      onMouseEnter={() => focusSelf()}
      onClick={select}
      className={`${TILE} ${focusRing(focused)} ${isOffline && !focused ? 'opacity-55' : ''}`}
    >
      <div
        className={`flex size-[9dvh] items-center justify-center rounded-[2.2dvh] transition-colors ${
          isOffline
            ? 'bg-white/[0.06] text-white/40'
            : 'bg-linear-to-br from-app-color/40 to-sky-600/30 text-app-color'
        }`}
      >
        {isOffline ? <WifiOff size="4dvh" /> : <Server size="4dvh" />}
      </div>

      <div className="mt-[2.6dvh] min-w-0">
        <div className="truncate text-[2.8dvh] leading-tight font-semibold text-white">{name}</div>
        <div className="mt-[0.6dvh] truncate font-mono text-[1.6dvh] text-white/45">{host}</div>
      </div>

      <div className="mt-auto flex items-end justify-between gap-[1dvh]">
        <StatusPill status={server.status} reconnecting={reconnecting} />
        {server.users.length > 0 && (
          <div className="flex -space-x-[1.2dvh]">
            {server.users.slice(0, 3).map((user) => (
              <UserAvatar
                key={user.id}
                user={user}
                serverUrl={server.url}
                className="size-[4dvh] text-[1.7dvh] ring-[0.3dvh] ring-[#0b1218]"
              />
            ))}
            {server.users.length > 3 && (
              <div className="flex size-[4dvh] items-center justify-center rounded-full bg-white/15 text-[1.5dvh] font-semibold text-white ring-[0.3dvh] ring-[#0b1218]">
                +{server.users.length - 3}
              </div>
            )}
          </div>
        )}
      </div>

      {focused && (
        <div className="absolute inset-x-0 -bottom-[7dvh] text-center text-[1.8dvh] text-white/60">
          {canSelect
            ? t('loginHintSelect')
            : isChecking
              ? t('loginServerChecking')
              : t('loginServerOfflineHint')}
        </div>
      )}
    </button>
  );
}

function StatusPill({
  status,
  reconnecting,
}: {
  status: DiscoveredServer['status'];
  reconnecting: boolean;
}) {
  const { t } = useTranslation();

  if (status === 'checking') {
    return (
      <div className="flex items-center gap-[0.8dvh] rounded-full bg-white/10 px-[1.4dvh] py-[0.6dvh] text-[1.5dvh] font-medium text-white/70">
        <Spinner size="1.6dvh" />
        {t('loginServerChecking')}
      </div>
    );
  }
  if (status === 'offline') {
    return (
      <div className="flex items-center gap-[0.8dvh] rounded-full bg-red-500/15 px-[1.4dvh] py-[0.6dvh] text-[1.5dvh] font-medium text-red-300">
        {reconnecting ? <Spinner size="1.6dvh" /> : null}
        {reconnecting ? t('loginReconnecting') : t('loginServerOffline')}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-[0.8dvh] rounded-full bg-emerald-500/15 px-[1.4dvh] py-[0.6dvh] text-[1.5dvh] font-medium text-emerald-300">
      <div className="relative size-[1dvh]">
        <div className="absolute inset-0 animate-ping rounded-full bg-emerald-400/60" />
        <div className="relative size-full rounded-full bg-emerald-400" />
      </div>
      {t('loginServerOnline')}
    </div>
  );
}

/** The last tile of the row: a server that the network search does not find. */
export const AddServerCard = memo(function AddServerCard({
  focusKey,
  onSelect,
}: {
  focusKey: string;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const { ref, focused, focusSelf } = useFocusable<object, HTMLButtonElement>({
    focusKey,
    onEnterPress: onSelect,
    onFocus: () => reveal(ref.current),
  });

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      onMouseEnter={() => focusSelf()}
      onClick={onSelect}
      className={`${TILE} items-center justify-center gap-[2.2dvh] text-center ${
        focused ? focusRing(true) : 'border-[0.3dvh] border-dashed border-white/15 bg-transparent'
      }`}
    >
      <div
        className={`flex size-[9dvh] items-center justify-center rounded-full transition-colors ${
          focused ? 'bg-white text-black' : 'bg-white/[0.08] text-white/70'
        }`}
      >
        <Plus size="4.4dvh" />
      </div>
      <div>
        <div className="text-[2.4dvh] font-semibold text-white">{t('loginAddServer')}</div>
        <div className="mt-[0.6dvh] text-[1.6dvh] text-white/45">{t('loginAddServerHint')}</div>
      </div>
    </button>
  );
});

export default memo(ServerCard);
