import { init, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { seerialQueryClient, setUnauthorizedHandler } from '@seerial/api';
import { rememberServer } from '@seerial/hooks';
import { startServerReconnection, useServerStore } from '@seerial/stores';
import { QueryClientProvider } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { initializeDownloads } from '@/features/downloads';
import DownloadDialog from '@/features/downloads/components/download-dialog';
import { GlobalMusicPlayer } from '@/features/music-player';
import { UpdatePrompt } from '@/features/updater';
import { useFeedbackSounds } from '@/shared/hooks/use-feedback-sounds';
import { useIdleCursor } from '@/shared/hooks/use-idle-cursor';
import { useRealtimeUpdates } from '@/shared/hooks/use-realtime-updates';
import { useSettingsStore } from '@/shared/stores';
import CardTransitionLayer from '@/shared/transitions/card-transition-layer';
import { ScreenCoverLayer } from '@/shared/transitions/screen-cover';
import AppRoutes from './routes/routes';
import {
  forgetAccount,
  getAccountId,
  rememberCurrentAccount,
  restoreSessionToken,
} from './shared/accounts/saved-accounts';
import './shared/localization/i18n';
import './shared/styles/react-doctor-fixes.css';

// Before any request: without connection they are answered from the downloads
void initializeDownloads().catch(console.error);

// Data already seen stays in memory half an hour: coming back to a screen shows it at once, while it
// is refreshed behind
seerialQueryClient.setDefaultOptions({
  ...seerialQueryClient.getDefaultOptions(),
  queries: {
    ...seerialQueryClient.getDefaultOptions().queries,
    gcTime: 30 * 60 * 1000,
    // Without network the downloads still answer
    networkMode: 'always',
  },
});

// Clear session and redirect to login whenever the server returns 401: the credentials were revoked
// (or expired), so the saved session of that user is forgotten too and the password is asked again
setUnauthorizedHandler(() => {
  const { selectedServer: server, currentUser: user, clearAuth } = useServerStore.getState();
  if (server && user) forgetAccount(getAccountId({ server, user }));
  clearAuth();
  window.location.replace('/login');
});

// The session of the last run, as complete as the saved accounts can make it, before any request
restoreSessionToken();
const startServer = useServerStore.getState().selectedServer;
if (startServer) rememberServer(startServer);

// While the server cannot be reached it is asked again every few seconds, and the session is kept:
// when it answers, the app goes back in by itself
startServerReconnection();

// Keeps the list of accounts of the settings up to date. Deferred: the token of a new login is
// stored right after the user
useServerStore.subscribe(() => queueMicrotask(rememberCurrentAccount));
rememberCurrentAccount();

function App() {
  useFeedbackSounds();
  useIdleCursor();
  useRealtimeUpdates();

  // Check the persisted server at startup; if it is unreachable, Root sends us back to the login
  useEffect(() => {
    void useServerStore.getState().initializeStatusChecks();
  }, []);

  // The first exclusive open of the audio device takes over a second: done now, not on the first song
  useEffect(() => {
    const { exclusiveAudio, receiverFormats } = useSettingsStore.getState().settings;
    if (!exclusiveAudio) return;
    void invoke('set_audio_exclusive', { enabled: true, codecs: receiverFormats })
      .then(() => invoke('warm_audio_device'))
      .catch(console.error);
  }, []);

  useEffect(() => {
    init({
      //debug: true, // Enable debug mode for spatial navigation
    });

    const focusFrame = window.requestAnimationFrame(() => {
      setFocus('continueWatching');
    });

    return () => window.cancelAnimationFrame(focusFrame);
  }, []);

  return (
    <BrowserRouter>
      <AppRoutes />
      <GlobalMusicPlayer />
      {/* Silent search for updates: asks the user after the intro if there is one */}
      <UpdatePrompt />
      <DownloadDialog />
      <CardTransitionLayer />
      <ScreenCoverLayer />
    </BrowserRouter>
  );
}

// biome-ignore lint/style/noNonNullAssertion: <Document should not be null since we control the HTML>
const root = createRoot(document.getElementById('root')!);
root.render(
  <QueryClientProvider client={seerialQueryClient}>
    <App />
  </QueryClientProvider>,
);
