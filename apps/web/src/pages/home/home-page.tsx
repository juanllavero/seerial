import { useGetLibraries } from '@seerial/api';
import type { Library } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useDataStore, useServerStore } from '@seerial/stores';
import { useEffect } from 'react';
import { shallow } from 'zustand/shallow';
import { HomePageContent, NoApiKey, NoContent, NotAvailableServer } from '@/features/home';
import LoadingInsideSidebar from '@/shared/ui/loading-inside-sidebar';

export default function HomePage() {
  const { serverOnline, apiKeyStatus, gettingServerStatus, gettingApiKeyStatus } = useServerStore(
    (state) => ({
      serverOnline: state.serverOnline,
      apiKeyStatus: state.apiKeyStatus,
      gettingServerStatus: state.gettingServerStatus,
      gettingApiKeyStatus: state.gettingApiKeyStatus,
    }),
    shallow,
  );
  const selectLibrary = useDataStore((state) => state.selectLibrary);
  const isAdmin = useIsAdmin();

  // Get Libraries
  // Same query as the sidebar, so a new order shows up here at once
  const { data: libraries, isLoading: loadingLibraries } = useGetLibraries<Library[]>({
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    selectLibrary(null);
  }, [selectLibrary]);

  if (loadingLibraries || gettingServerStatus || gettingApiKeyStatus) {
    return <LoadingInsideSidebar />;
  }

  if (!serverOnline) {
    return <NotAvailableServer />;
  }

  // Only admins can configure the TMDB key, so other users are not blocked by it
  if (!apiKeyStatus && isAdmin) {
    return <NoApiKey />;
  }

  if (!libraries || libraries.length === 0) {
    return <NoContent />;
  }

  return <HomePageContent libraries={libraries} />;
}
