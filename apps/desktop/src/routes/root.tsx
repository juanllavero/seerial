import { useServerStore } from '@seerial/stores';
import { type JSX, useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { hasFinishedDownloads, useDownloadsStore } from '@/features/downloads/catalog';
import { useConnectivityStore } from '@/features/downloads/connectivity-store';
import { isDownloadsPath, playerVideoId } from '@/features/downloads/scope';
import LogoIntro from '@/features/home/components/logo-intro';

const PUBLIC_PATHS = ['/login', '/link'];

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

  const isPublic = PUBLIC_PATHS.includes(location.pathname);
  const serverDown = serverOnline === false;

  // Unreachable server: drop the session and the selection so the login page shows the server
  // list again (otherwise it would redirect straight back to /home with the dead server)
  useEffect(() => {
    // With downloads the session stays: they can be watched meanwhile
    if (serverDown && user && server && loaded && !hasDownloads) {
      const { clearAuth, setSelectedServer } = useServerStore.getState();
      clearAuth();
      setSelectedServer(null);
    }
  }, [serverDown, user, server, loaded, hasDownloads]);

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
  } else if (!user || !server) {
    routeContent = isPublic ? <Outlet /> : <Navigate to="/login" replace />;
  } else if (serverDown) {
    routeContent = <Navigate to="/login" replace />;
  } else {
    routeContent = <Outlet />;
  }

  return (
    <>
      <LogoIntro />
      {routeContent}
    </>
  );
}

export default Root;
