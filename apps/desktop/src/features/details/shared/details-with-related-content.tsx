import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import type { ItemType, LibraryType } from '@seerial/domain';
import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigationType } from 'react-router';
import { NavigationContainer } from '@/shared/components/navigation';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import ChevronIndicator from './chevron-indicator';
import RelatedContentContext from './related-content-context';
import RelatedContentPage from './related-content-page';

interface DetailsWithRelatedContentProps {
  children: React.ReactNode;
  background?: React.ReactNode;
  collectionId?: string;
  currentItemId?: string;
  currentItemType?: ItemType;
  libraryType?: LibraryType;
}

const slideTransition = {
  type: 'tween' as const,
  duration: 0.35,
  ease: 'easeInOut' as const,
};

/**
 * Item opened from the related content page. Coming back to its owner (history POP) reopens the
 * related page on that same item instead of dropping the user on the play button.
 */
const relatedReturn: { ownerItemId?: string; focusKey?: string } = {};

function DetailsWithRelatedContent({
  children,
  background,
  collectionId,
  currentItemId,
  currentItemType,
  libraryType,
}: DetailsWithRelatedContentProps) {
  const navigationType = useNavigationType();
  const [isRelatedVisible, setIsRelatedVisible] = useState(false);
  const [restoreFocusKey, setRestoreFocusKey] = useState<string | undefined>(undefined);
  const previousFocusRef = useRef<string>(NavigationFocusKeys.details.playButton);
  const hasRelatedContent = !!collectionId;

  const navigateToRelated = useCallback(() => {
    if (!collectionId) return;
    previousFocusRef.current = getCurrentFocusKey() || NavigationFocusKeys.details.playButton;
    setRestoreFocusKey(undefined);
    setIsRelatedVisible(true);
  }, [collectionId]);

  const navigateFromRelated = useCallback(() => {
    setIsRelatedVisible(false);
    requestAnimationFrame(() => {
      setFocus(previousFocusRef.current);
    });
  }, []);

  const handleOpenRelatedItem = useCallback(
    (focusKey: string) => {
      relatedReturn.ownerItemId = currentItemId;
      relatedReturn.focusKey = focusKey;
    },
    [currentItemId],
  );

  // Back from an item opened in the related page: show the related page again on that item
  useEffect(() => {
    if (!currentItemId || !collectionId || relatedReturn.ownerItemId !== currentItemId) return;

    const focusKey = relatedReturn.focusKey;
    relatedReturn.ownerItemId = undefined;
    relatedReturn.focusKey = undefined;

    if (navigationType !== 'POP') return;

    setRestoreFocusKey(focusKey);
    setIsRelatedVisible(true);
  }, [collectionId, currentItemId, navigationType]);

  const contextValue = {
    navigateToRelated,
    hasRelatedContent,
  };

  // Both halves are always mounted (the related page waits off-screen to slide in). Each one is a
  // focus boundary and only the visible one is focusable: otherwise the arrows jumped to elements
  // of the hidden half and the focus seemed lost.
  return (
    <LazyMotion features={domAnimation}>
      <RelatedContentContext.Provider value={contextValue}>
        <div className="relative w-screen h-screen overflow-hidden">
          {background}
          <m.div
            className="absolute inset-0 w-full h-full z-10"
            animate={{ x: isRelatedVisible ? '-100%' : '0%' }}
            transition={slideTransition}
          >
            <NavigationContainer
              className="h-full w-full"
              customFocusKey="details-main"
              isFocusBoundary
              focusable={!isRelatedVisible}
            >
              {children}
            </NavigationContainer>
            <AnimatePresence>
              {hasRelatedContent && !isRelatedVisible && <ChevronIndicator />}
            </AnimatePresence>
          </m.div>

          <m.div
            className="absolute top-0 left-full w-full h-full z-10"
            animate={{ x: isRelatedVisible ? '-100%' : '0%' }}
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
                  currentItemId={currentItemId}
                  currentItemType={currentItemType}
                  libraryType={libraryType}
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
