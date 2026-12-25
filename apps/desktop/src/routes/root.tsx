import { useServerStore } from '@seerial/stores';
import type { JSX } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { hasFinishedDownloads, useDownloadsStore } from '@/features/downloads/catalog';
import { useConnectivityStore } from '@/features/downloads/connectivity-store';
import { isDownloadsPath, playerVideoId } from '@/features/downloads/scope';
import LogoIntro from '@/features/home/components/logo-intro';

const PUBLIC_PATHS = ['/login', '/link'];

/**
 * Without a session only the public pages are open. An unreachable server keeps the session: the
 * login shows the servers while the connection is tried again every few seconds (see
 * startServerReconnection), and leaves by itself when it answers. Only a 401 (credentials revoked)
 * closes the session.
 */
function sessionGate(pathname: string, hasSession: boolean, serverDown: boolean): JSX.Element {
  const open = hasSession ? !serverDown || pathname === '/login' : PUBLIC_PATHS.includes(pathname);
  return open ? <Outlet /> : <Navigate to="/login" replace />;
}

function Root() {
  const location = useLocation();
  const { user, server, serverOnline } = useServerStore(
    (state) => ({
      user: state.currentUser,
      server: state.selectedServer,
      serverOnline: state.serverOnline,
    }),
    shallow,
  );

  const offline = useConnectivityStore((state) => state.offline);
  const { loaded, hasDownloads, playingDownload } = useDownloadsStore((state) => {
    const videoId = playerVideoId(location.pathname);
    return {
      loaded: state.loaded,
      hasDownloads: hasFinishedDownloads(state.catalog),
      playingDownload: !!videoId && state.catalog.entries[`video:${videoId}`]?.status === 'done',
    };
  }, shallow);

  const serverDown = serverOnline === false;

  let routeContent: JSX.Element;

  // The login asked from the downloads screen
  const askedLogin = location.pathname === '/login' && !!location.state?.fromDownloads;
  const inDownloads = isDownloadsPath(location.pathname) || playingDownload;

  if (!loaded) {
    routeContent = <div className="h-full w-full bg-black" />;
  } else if (hasDownloads && (offline || serverDown)) {
    // Only the downloads: never back to the login or the server list by itself
    routeContent = inDownloads || askedLogin ? <Outlet /> : <Navigate to="/downloads" replace />;
  } else if (inDownloads) {
    routeContent = <Outlet />;
  } else {
    routeContent = sessionGate(location.pathname, !!user && !!server, serverDown);
  }

  return (
    <>
      <LogoIntro />
      {routeContent}
    </>
  );
}

export default Root;
