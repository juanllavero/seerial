import { TooltipProvider } from '@radix-ui/react-tooltip';
import { seerialQueryClient, setUnauthorizedHandler } from '@seerial/api';
import { startServerReconnection, useServerStore } from '@seerial/stores';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useTranslation } from 'react-i18next';
import { BrowserRouter } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { LOCAL_SERVER } from '@/shared/lib/constants';
import { updateAppLanguage } from '../shared/localization/helpers/language-helpers';
import '../shared/localization/i18n';
import { AppRoutes } from './routes/routes';

// Clear session and redirect to login whenever the server returns 401
setUnauthorizedHandler(() => {
  useServerStore.getState().clearAuth();
  window.location.replace('/login');
});

// While the server cannot be reached it is asked again every few seconds; the session is kept, so
// when it answers the app goes on by itself
startServerReconnection();

function App() {
  const { i18n } = useTranslation();
  const { selectedServer, setSelectedServer, initializeStatusChecks } = useServerStore(
    (state) => ({
      selectedServer: state.selectedServer,
      setSelectedServer: state.setSelectedServer,
      initializeStatusChecks: state.initializeStatusChecks,
    }),
    shallow,
  );

  useEffect(() => {
    updateAppLanguage(i18n);
  }, [i18n]);

  useEffect(() => {
    if (selectedServer?.url !== LOCAL_SERVER.url) {
      setSelectedServer(LOCAL_SERVER);
    }
  }, [selectedServer?.url, setSelectedServer]);

  useEffect(() => {
    // Check server and API key status on app load
    initializeStatusChecks();
  }, [initializeStatusChecks]);

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

const rootElement = document.getElementById('app');

if (!rootElement) {
  throw new Error('Root element with id "app" was not found.');
}

const root = createRoot(rootElement);
root.render(
  <QueryClientProvider client={seerialQueryClient}>
    <TooltipProvider>
      <App />
    </TooltipProvider>
  </QueryClientProvider>,
);
