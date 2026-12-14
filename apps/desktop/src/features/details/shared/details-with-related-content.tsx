import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import type { ItemType, LibraryType } from '@seerial/domain';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { NavigationContainer } from '@/shared/components/navigation';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import BlurredBackdrop from './blurred-backdrop';
import RelatedContentContext from './related-content-context';
import RelatedContentPage, { useRelatedContentData } from './related-content-page';

interface DetailsWithRelatedContentProps {
  children: React.ReactNode;
  background?: React.ReactNode;
  /** Image of that background, shown blurred behind the related content. */
  backgroundSrc?: string;
  collectionId?: string;
  /** For the page of a playlist, which has its own extras. */
  playlistId?: string;
  currentItemId?: string;
  currentItemType?: ItemType;
  libraryType?: LibraryType;
  /** The details keep the arrows inside; the scene lets them out while it shows the home. */
  isFocusBoundary?: boolean;
}

/**
 * The curve of the sheets of iOS: it leaves fast and takes most of the time to settle. As a CSS
 * transition, which the compositor runs whatever the main thread is doing.
 */
const SLIDE_TIMING = '650ms cubic-bezier(0.32, 0.72, 0, 1)';

/**
 * Chain of items opened from the related content page, starting at `originItemId`. Coming back to
 * the origin (history POP) reopens the related page on the item opened from it instead of dropping
 * the user on the play button. `currentItemId` is the last item of the chain: from there, opening
 * another related item replaces it in the history, so back goes straight to the origin instead of
 * through every item visited.
 */
const relatedReturn: { originItemId?: string; currentItemId?: string; focusKey?: string } = {};

/**
 * The extra opened in the player and the entry of the history it was opened from: coming back to
 * that entry reopens the related page on it. The player is another route, so nothing else is kept.
 */
const playbackReturn: { locationKey?: string; focusKey?: string } = {};

function DetailsWithRelatedContent({
  children,
  background,
  backgroundSrc,
  collectionId,
  playlistId,
  currentItemId,
  currentItemType,
  libraryType,
  isFocusBoundary = true,
}: DetailsWithRelatedContentProps) {
  const navigationType = useNavigationType();
  const { key: locationKey } = useLocation();
  // From the first render, so that the related page is already there instead of sliding in
  const [returningFocusKey] = useState(() =>
    navigationType === 'POP' && playbackReturn.locationKey === locationKey
      ? playbackReturn.focusKey
      : undefined,
  );
  const [isRelatedVisible, setIsRelatedVisible] = useState(returningFocusKey !== undefined);
  const [restoreFocusKey, setRestoreFocusKey] = useState(returningFocusKey);

  useEffect(() => {
    if (playbackReturn.locationKey === locationKey) playbackReturn.locationKey = undefined;
  }, [locationKey]);

  const handlePlayExtra = useCallback(
    (focusKey: string) => {
      playbackReturn.locationKey = locationKey;
      playbackReturn.focusKey = focusKey;
    },
    [locationKey],
  );
  const previousFocusRef = useRef<string>(NavigationFocusKeys.details.playButton);
  const relatedData = useRelatedContentData({
    collectionId,
    playlistId,
    currentItemId,
    currentItemType,
    libraryType,
  });
  // Nothing else in the collection (the type of the library it came from is not repeated): nothing to open
  const hasRelatedContent = !!(collectionId || playlistId) && relatedData.hasContent;

  const navigateToRelated = useCallback(() => {
    if (!hasRelatedContent) return;
    previousFocusRef.current = getCurrentFocusKey() || NavigationFocusKeys.details.playButton;
    setRestoreFocusKey(undefined);
    setIsRelatedVisible(true);
  }, [hasRelatedContent]);

  const navigateFromRelated = useCallback(() => {
    setIsRelatedVisible(false);
    requestAnimationFrame(() => {
      setFocus(previousFocusRef.current);
    });
  }, []);

  const handleOpenRelatedItem = useCallback(
    (focusKey: string, openedItemId: string): boolean => {
      // Already inside a chain: the origin and its card stay, this item is replaced by the next
      if (relatedReturn.originItemId && relatedReturn.currentItemId === currentItemId) {
        relatedReturn.currentItemId = openedItemId;
        return true;
      }
      if (!currentItemId) return false;
      relatedReturn.originItemId = currentItemId;
      relatedReturn.currentItemId = openedItemId;
      relatedReturn.focusKey = focusKey;
      return false;
    },
    [currentItemId],
  );

  // Another item of the same kind keeps this component mounted: the related page that was open
  // must go away, or nothing shows that the user has navigated. Declared before the effect below:
  // coming back (POP) to the owner of the related page reopens it
  const previousItemIdRef = useRef(currentItemId);
  useEffect(() => {
    if (previousItemIdRef.current === currentItemId) return;
    previousItemIdRef.current = currentItemId;

    const isReturningToRelated =
      navigationType === 'POP' && relatedReturn.originItemId === currentItemId;
    if (isReturningToRelated) return;

    setIsRelatedVisible(false);
    setRestoreFocusKey(undefined);
    // The focus was on a card of the related page, which is not focusable anymore
    const frame = window.requestAnimationFrame(() => {
      setFocus(NavigationFocusKeys.details.playButton);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentItemId, navigationType]);

  // Back from an item opened in the related page: show the related page again on that item
  useEffect(() => {
    if (!currentItemId || !collectionId || relatedReturn.originItemId !== currentItemId) return;

    const focusKey = relatedReturn.focusKey;
    relatedReturn.originItemId = undefined;
    relatedReturn.currentItemId = undefined;
    relatedReturn.focusKey = undefined;

    if (navigationType !== 'POP') return;

    setRestoreFocusKey(focusKey);
    setIsRelatedVisible(true);
  }, [collectionId, currentItemId, navigationType]);

  const contextValue = {
    navigateToRelated,
    hasRelatedContent,
    isRelatedVisible,
  };

  const slideStyle: React.CSSProperties = {
    transform: isRelatedVisible ? 'translateY(-100%)' : 'none',
    transition: `transform ${SLIDE_TIMING}`,
  };

  // Both halves are always mounted (the related page waits below the screen to slide up). Each one is a
  // focus boundary and only the visible one is focusable: otherwise the arrows jumped to elements
  // of the hidden half and the focus seemed lost.
  return (
    <RelatedContentContext.Provider value={contextValue}>
      <div className="relative w-screen h-screen overflow-hidden">
        {background}
        {hasRelatedContent && (
          <BlurredBackdrop
            imageSrc={backgroundSrc}
            visible={isRelatedVisible}
            transition={SLIDE_TIMING}
          />
        )}
        <div className="absolute inset-0 w-full h-full z-10" style={slideStyle}>
          <NavigationContainer
            className="h-full w-full"
            customFocusKey="details-main"
            isFocusBoundary={isFocusBoundary}
            focusable={!isRelatedVisible}
          >
            {children}
          </NavigationContainer>
        </div>

        <div className="absolute top-full left-0 w-full h-full z-10" style={slideStyle}>
          {hasRelatedContent && (
            <NavigationContainer
              className="h-full w-full"
              customFocusKey="details-related"
              isFocusBoundary
              focusable={isRelatedVisible}
            >
              <RelatedContentPage
                data={relatedData}
                isVisible={isRelatedVisible}
                initialFocusKey={restoreFocusKey}
                onOpenItem={handleOpenRelatedItem}
                onPlayExtra={handlePlayExtra}
                onNavigateBack={navigateFromRelated}
              />
            </NavigationContainer>
          )}
        </div>
      </div>
    </RelatedContentContext.Provider>
  );
}

export default memo(DetailsWithRelatedContent);
