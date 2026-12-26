import { useGradientStore } from '@seerial/stores';
import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import { memo, type ReactElement, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  type Location,
  type NavigationType,
  UNSAFE_LocationContext,
  useLocation,
  useMatch,
  useNavigationType,
  useOutlet,
} from 'react-router';
import { useConnectivityStore } from '@/features/downloads/connectivity-store';
import { GradientBackground } from '@/shared/components/backgrounds';
import { useLingering } from '@/shared/hooks/use-lingering';
import { useCardTransition } from '@/shared/transitions/card-transition';
import { HOME_TRANSITION } from '@/shared/transitions/home-to-details';
import TopBar from './components/top-bar';

// Out quickly and in a little slower: the new page does not wait long for the old one to go. When a
// card is opening or closing its page (card-transition.ts) the change is done in one frame, with no
// fade: in between, the page would be gone and only the gradient behind it would be seen.
const FADE_EASE = [0.25, 0.1, 0.25, 1] as const;
const pageVariants = {
  initial: (instant: boolean) => ({ opacity: instant ? 1 : 0 }),
  animate: { opacity: 1, transition: { duration: 0.22, ease: FADE_EASE } },
  exit: (instant: boolean) => ({
    opacity: instant ? 1 : 0,
    transition: { duration: instant ? 0 : 0.12, ease: FADE_EASE },
  }),
};

/** Key of the page that is both the home and the details of a title (features/scene). */
const SCENE_KEY = 'scene';

/**
 * A page and the location it was rendered with. It always sees that one: while the next page is
 * coming in the router already has another location, and a page that reads its state from it
 * (details do) would lose it while it fades out.
 */
type OutletSnapshot = {
  key: string;
  element: ReactElement | null;
  location: Location;
  navigationType: NavigationType;
};

interface TopBarLayoutState {
  renderedOutlet: OutletSnapshot;
  /**
   * Key of the element that animates. It changes with every page that leaves and enters, and is
   * never a route key: going back to a route that is already the key would make the page that is
   * leaving and the one that enters the same element, and nothing would ever be committed.
   */
  motionKey: number;
  isPageVisible: boolean;
  renderedHideTopBar: boolean;
}

type TopBarLayoutAction =
  | { type: 'sync-current'; outlet: OutletSnapshot; hideTopBar: boolean }
  | { type: 'queue-next' }
  | { type: 'commit-next'; outlet: OutletSnapshot; hideTopBar: boolean };

function topBarLayoutReducer(
  state: TopBarLayoutState,
  action: TopBarLayoutAction,
): TopBarLayoutState {
  switch (action.type) {
    case 'sync-current':
      return {
        ...state,
        renderedOutlet: action.outlet,
        renderedHideTopBar: action.hideTopBar,
        isPageVisible: true,
      };
    case 'queue-next':
      return {
        ...state,
        isPageVisible: false,
      };
    case 'commit-next':
      return {
        ...state,
        motionKey: state.motionKey + 1,
        renderedOutlet: action.outlet,
        renderedHideTopBar: action.hideTopBar,
        isPageVisible: true,
      };
    default:
      return state;
  }
}

const TopBarLayout = () => {
  const gradientImageSrc = useGradientStore((state) => state.gradientImageSrc);
  const routeLocation = useLocation();
  const outlet = useOutlet();
  const { pathname, key: routeKey } = routeLocation;
  const navigationType = useNavigationType();
  const isMovieDetails = useMatch('details/movie/:movieId');
  const isSeriesDetails = useMatch('details/series/:seriesId');
  // The home and the details of a title are the same page: going from one to the other is not a
  // change of page, so the key does not change and nothing is replaced or faded
  const pageKey = pathname === '/home' || isMovieDetails || isSeriesDetails ? SCENE_KEY : routeKey;
  const snapshot = useMemo(
    () => ({ key: pageKey, element: outlet, location: routeLocation, navigationType }),
    [pageKey, outlet, routeLocation, navigationType],
  );
  const isCardTransition = useCardTransition((state) => state.phase !== 'idle');
  const pendingOutletRef = useRef<OutletSnapshot | null>(null);
  const pendingHideTopBarRef = useRef<boolean | null>(null);
  const [layoutState, dispatchLayout] = useReducer(topBarLayoutReducer, {
    renderedOutlet: snapshot,
    motionKey: 0,
    isPageVisible: true,
    renderedHideTopBar: false,
  });
  const { renderedOutlet, motionKey, isPageVisible, renderedHideTopBar } = layoutState;

  const isAlbumDetails = useMatch('details/album/:albumId');
  const isPlaylistDetails = useMatch('details/playlist/:playlistId');
  const isCollectionDetails = useMatch('details/collection/:collectionId/:type');
  const isDownloadDetails = useMatch('downloads/details/:type/:id');
  const hideTopBar = !!(
    isMovieDetails ||
    isSeriesDetails ||
    isAlbumDetails ||
    isPlaylistDetails ||
    isCollectionDetails ||
    isDownloadDetails
  );
  // Without connection there is nowhere to go from the downloads: no bar, no settings
  const offline = useConnectivityStore((state) => state.offline);

  // The bar of the scene: laid over it, in the home, and leaving (up, fading out) while the
  // details come
  const isSceneOnScreen = renderedOutlet.key === SCENE_KEY;
  const sceneMode = isSceneOnScreen
    ? renderedOutlet.location.pathname === '/home'
      ? 'home'
      : 'details'
    : null;
  const isTopBarWanted = !offline && (sceneMode ? sceneMode === 'home' : !renderedHideTopBar);
  // It stays a moment, to leave moving, only when the scene is the one that hides it: any other
  // page that has no bar just has none
  const isTopBarLingering = useLingering(isTopBarWanted, HOME_TRANSITION.leaveMs + 50);
  const isTopBarMounted = isTopBarWanted || (isTopBarLingering && sceneMode === 'details');
  // Back in the home it is mounted out of the screen, and comes in one frame later
  const [isTopBarRevealed, setIsTopBarRevealed] = useState(sceneMode !== 'details');
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsTopBarRevealed(sceneMode !== 'details'));
    return () => window.cancelAnimationFrame(frame);
  }, [sceneMode]);
  const isTopBarOut = sceneMode !== null && (sceneMode === 'details' || !isTopBarRevealed);

  useEffect(() => {
    if (pageKey === renderedOutlet.key) {
      dispatchLayout({ type: 'sync-current', outlet: snapshot, hideTopBar });
      return;
    }

    pendingOutletRef.current = snapshot;
    pendingHideTopBarRef.current = hideTopBar;
    dispatchLayout({ type: 'queue-next' });
  }, [snapshot, pageKey, renderedOutlet.key, hideTopBar]);

  const handleExitComplete = () => {
    if (!pendingOutletRef.current) {
      return;
    }

    dispatchLayout({
      type: 'commit-next',
      outlet: pendingOutletRef.current,
      hideTopBar: pendingHideTopBarRef.current ?? false,
    });
    pendingOutletRef.current = null;
    pendingHideTopBarRef.current = null;
  };

  return (
    <LazyMotion features={domAnimation}>
      <div
        className="seerial-app-shell w-full h-full m-0 flex flex-col items-center justify-end overflow-hidden"
        style={{ backgroundColor: 'var(--seerial-app-shell-background, black)' }}
      >
        <GradientBackground imageSrc={gradientImageSrc} index={0} />
        {isTopBarMounted && (
          <div
            // Copied, as it looks, to fade it out while a cover opens (fadeOutPageSnapshot)
            data-page-snapshot
            style={{
              // The scene is laid out over the whole screen and the bar goes over it
              ...(isSceneOnScreen
                ? { position: 'absolute', top: 0, left: 0, width: '100%', zIndex: 60 }
                : {}),
              opacity: isTopBarOut ? 0 : 1,
              transform: isTopBarOut ? 'translateY(-100%)' : 'none',
              transition: `transform ${HOME_TRANSITION.leaveMs}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${HOME_TRANSITION.leaveMs}ms ease-out`,
            }}
          >
            <TopBar />
          </div>
        )}

        <AnimatePresence
          mode="wait"
          initial={false}
          custom={isCardTransition}
          onExitComplete={handleExitComplete}
        >
          {isPageVisible && (
            <m.div
              key={motionKey}
              data-page-snapshot
              className="w-full flex-1 min-h-0"
              variants={pageVariants}
              custom={isCardTransition}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <UNSAFE_LocationContext.Provider
                value={{
                  location: renderedOutlet.location,
                  navigationType: renderedOutlet.navigationType,
                }}
              >
                {/* Keyed: the scene is the same element while the route goes from the home to the details */}
                <div key={renderedOutlet.key} style={{ display: 'contents' }}>
                  {renderedOutlet.element}
                </div>
              </UNSAFE_LocationContext.Provider>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </LazyMotion>
  );
};

export default memo(TopBarLayout);
