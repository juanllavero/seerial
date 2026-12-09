import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import type { ItemType, LibraryType } from '@seerial/domain';
import { domAnimation, LazyMotion, m } from 'framer-motion';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router';
import { NavigationContainer } from '@/shared/components/navigation';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import RelatedContentContext from './related-content-context';
import RelatedContentPage, { useRelatedContentData } from './related-content-page';

interface DetailsWithRelatedContentProps {
  children: React.ReactNode;
  background?: React.ReactNode;
  collectionId?: string;
  currentItemId?: string;
  currentItemType?: ItemType;
  libraryType?: LibraryType;
  /** The details keep the arrows inside; the scene lets them out while it shows the home. */
  isFocusBoundary?: boolean;
}

const slideTransition = {
  type: 'tween' as const,
  duration: 0.35,
  ease: 'easeInOut' as const,
};

/**
 * Chain of items opened from the related content page, starting at `originItemId`. Coming back to
 * the origin (history POP) reopens the related page on the item opened from it instead of dropping
 * the user on the play button. `currentItemId` is the last item of the chain: from there, opening
 * another related item replaces it in the history, so back goes straight to the origin instead of
 * through every item visited.
 */
const relatedReturn: { originItemId?: string; currentItemId?: string; focusKey?: string } = {};

function DetailsWithRelatedContent({
  children,
  background,
  collectionId,
  currentItemId,
  currentItemType,
  libraryType,
  isFocusBoundary = true,
}: DetailsWithRelatedContentProps) {
  const navigationType = useNavigationType();
  const [isRelatedVisible, setIsRelatedVisible] = useState(false);
  const [restoreFocusKey, setRestoreFocusKey] = useState<string | undefined>(undefined);
  const previousFocusRef = useRef<string>(NavigationFocusKeys.details.playButton);
  const relatedData = useRelatedContentData({
    collectionId,
    currentItemId,
    currentItemType,
    libraryType,
  });
  // Nothing else in the collection (the type of the library it came from is not repeated): nothing to open
  const hasRelatedContent = !!collectionId && relatedData.hasContent;

  const navigateToRelated = useCallback(() => {
    if (!collectionId || !hasRelatedContent) return;
    previousFocusRef.current = getCurrentFocusKey() || NavigationFocusKeys.details.playButton;
    setRestoreFocusKey(undefined);
    setIsRelatedVisible(true);
  }, [collectionId, hasRelatedContent]);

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
  };

  // Both halves are always mounted (the related page waits below the screen to slide up). Each one is a
  // focus boundary and only the visible one is focusable: otherwise the arrows jumped to elements
  // of the hidden half and the focus seemed lost.
  return (
    <LazyMotion features={domAnimation}>
      <RelatedContentContext.Provider value={contextValue}>
        <div className="relative w-screen h-screen overflow-hidden">
          {background}
          <m.div
            className="absolute inset-0 w-full h-full z-10"
            animate={{ y: isRelatedVisible ? '-100%' : '0%' }}
            transition={slideTransition}
          >
            <NavigationContainer
              className="h-full w-full"
              customFocusKey="details-main"
              isFocusBoundary={isFocusBoundary}
              focusable={!isRelatedVisible}
            >
              {children}
            </NavigationContainer>
          </m.div>

          <m.div
            className="absolute top-full left-0 w-full h-full z-10"
            animate={{ y: isRelatedVisible ? '-100%' : '0%' }}
            transition={slideTransition}
          >
            {hasRelatedContent && (
              <NavigationContainer
                className="h-full w-full"
                customFocusKey="details-related"
                isFocusBoundary
                focusable={isRelatedVisible}
              >
                <RelatedContentPage
                  collectionId={collectionId}
                  data={relatedData}
                  isVisible={isRelatedVisible}
                  initialFocusKey={restoreFocusKey}
                  onOpenItem={handleOpenRelatedItem}
                  onNavigateBack={navigateFromRelated}
                />
              </NavigationContainer>
            )}
          </m.div>
        </div>
      </RelatedContentContext.Provider>
    </LazyMotion>
  );
}

export default memo(DetailsWithRelatedContent);
