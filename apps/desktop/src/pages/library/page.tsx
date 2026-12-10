import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useGetLibraryContent } from '@seerial/api';
import type { LibraryItem } from '@seerial/domain';
import { useServerStore, useWebSocketStore } from '@seerial/stores';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { shallow } from 'zustand/shallow';
import { LibraryContent } from '@/features/library-content';
import Loading from '@/shared/components/loading';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationFocusKeys } from '@/shared/navigation/constants';

function LibraryPage() {
  const { libraryId, type } = useParams();
  const navigate = useNavigate();
  const { connectWS } = useWebSocketStore((state) => ({ connectWS: state.connectWS }), shallow);
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const [selectedElement, setSelectedElement] = useState<LibraryItem | null>(null);

  useEffect(() => {
    if (serverUrl) {
      connectWS();
    }
  }, [serverUrl, connectWS]);

  const { data: libraryContent, isLoading } = useGetLibraryContent<LibraryItem[]>(libraryId ?? '', {
    enabled: !!libraryId && !!type && serverUrl !== '',
  });

  const libraryContentIds = useMemo(
    () => new Set((libraryContent ?? []).map((item) => item.id)),
    [libraryContent],
  );

  const handleBackFromLibrary = useCallback(() => {
    const currentFocusKey = getCurrentFocusKey();
    const isLibraryContentFocused = !!currentFocusKey && libraryContentIds.has(currentFocusKey);

    if (isLibraryContentFocused) {
      setFocus(NavigationFocusKeys.topBar.container);
      return;
    }

    navigate('/home');
  }, [libraryContentIds, navigate]);

  useKeyboardBack({
    enabled: !isLoading,
    navigateOnBack: false,
    preAction: handleBackFromLibrary,
  });

  if (isLoading) {
    return <Loading />;
  }

  if (!libraryContent || libraryContent.length === 0) return <span>Library not found</span>;

  return (
    <LibraryContent
      content={libraryContent}
      libraryId={libraryId}
      libraryType={type}
      selectedElement={selectedElement}
      setSelectedElement={setSelectedElement}
      scrollMode="center"
    />
  );
}

export default LibraryPage;
