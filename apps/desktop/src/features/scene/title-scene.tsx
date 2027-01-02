import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { type DetailsData, type LibraryType, LibraryTypes } from '@seerial/domain';
import { t as translate } from 'i18next';
import {
  type ReactNode,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useParams } from 'react-router';
import MovieVideosList from '@/features/details/movie/components/movie-videos-list';
import EpisodesList from '@/features/details/series/components/episodes-list';
import SeasonSelector from '@/features/details/series/components/season-selector';
import DetailsWithRelatedContent from '@/features/details/shared/details-with-related-content';
import { movieActions, seriesActions } from '@/features/downloads/actions';
import { videoKey } from '@/features/downloads/types';
import ContinueWatchingContent from '@/features/home/components/continue-watching-content';
import HomeHeroImage from '@/features/home/components/home-hero-image';
import { getSelectedInfoItems } from '@/features/home/home-info-items';
import { useSubtitleEditorActions } from '@/features/subtitle-editor/use-subtitle-editor-actions';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import GradientBackground from '@/shared/components/backgrounds/gradient-background';
import DetailsActionRow from '@/shared/components/details/details-action-row';
import DetailsBackgroundPlayback from '@/shared/components/details/details-background-playback';
import DetailsInfo from '@/shared/components/details/details-info';
import type { DetailsInfoProps } from '@/shared/components/details/details-info.types';
import DetailsOptionsMenu from '@/shared/components/details/details-options-menu';
import VideoRowSkeleton, {
  MAX_SKELETON_COUNT,
} from '@/shared/components/details/video-row-skeleton';
import Loading from '@/shared/components/loading';
import Page from '@/shared/components/page';
import { Subtitle, Title } from '@/shared/components/text';
import { PerfProfiler, watchFrames } from '@/shared/debug/perf';
import { useLingering } from '@/shared/hooks/use-lingering';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import {
  reportPageBackdrop,
  useCardEntering,
  useRiseBase,
} from '@/shared/transitions/card-transition';
import { COLORS_DARKNESS, DETAILS_DARKNESS } from '@/shared/transitions/details-darkness';
import { HOME_LOGO_HEIGHT, HOME_TRANSITION } from '@/shared/transitions/home-to-details';
import { setInputLocked } from '@/shared/transitions/input-lock';
import { SceneContext, type SceneMode } from '@/shared/transitions/scene-context';
import { getVideoName } from '@/shared/utils/movie-videos';
import { useHomeSelection } from './home-selection';
import { useHomeModel } from './use-home-model';
import { useMovieModel } from './use-movie-model';
import { useSeriesModel } from './use-series-model';
import './title-scene.css';

/** The hero of the home covers 70% of the screen: it grows by this much to cover all of it. */
const HERO_GROWN_SCALE = 100 / 70;
/** The image of the home waits this long for the focus to rest before it changes. */
const HERO_IMAGE_DELAY_MS = 90;
/** Space between the info and what is under it. */
const INFO_GAP = '1rem';
/** Shade of the details under the info, in the bottom left corner. */
const INFO_SHADE =
  'radial-gradient(ellipse 65% 75% at 0% 100%, rgb(0 0 0 / 55%), rgb(0 0 0 / 30%) 80%, transparent 100%)';
/**
 * With a list of episodes or videos the info rests higher and the list takes the whole width: a
 * bigger corner and a band along the bottom. The top right of the image stays clear.
 */
const INFO_AND_LIST_SHADE = [
  'linear-gradient(to top, rgb(0 0 0 / 95%), rgb(0 0 0 / 35%) 30%, transparent 55%)',
  'radial-gradient(ellipse 75% 100% at 0% 100%, rgb(0 0 0 / 55%), rgb(0 0 0 / 35%) 55%, transparent 100%)',
].join(', ');

/** Strength of the grain under the shade: each pixel moves a level or two. */
const GRAIN_OPACITY = 0.02;

/** The image growing to cover the screen, or shrinking back (a moment later: see `gradientLeadMs`). */
function heroTransition(isGoingHome: boolean): string {
  const delay = isGoingHome ? HOME_TRANSITION.gradientLeadMs : 0;
  const timing = `${HOME_TRANSITION.heroMs}ms ${HOME_TRANSITION.ease} ${delay}ms`;
  return `transform ${timing}, opacity ${timing}`;
}

/**
 * The color behind the image: in the home it is there at once; going to the details it goes away
 * once the soft left edge of the image has, unless a video is shown, which comes in over it.
 */
function gradientTransition(isHome: boolean, isVideoShown: boolean): string {
  if (isHome) return 'none';
  if (isVideoShown) return `opacity ${HOME_TRANSITION.heroMs}ms ease-in-out`;
  return `opacity 0ms linear ${HOME_TRANSITION.edgeFadeOutDelayMs + HOME_TRANSITION.edgeFadeOutMs}ms`;
}

type DetailsKind = 'movie' | 'series';

/** What the route (and the card it came from) asked for: kept while the details leave. */
interface HeldDetails {
  kind?: DetailsKind;
  id?: string;
  cachedDetails?: DetailsData;
  libraryType?: LibraryType;
  collectionId?: string;
  numberOfItems?: number;
  currentSeasonNumber?: number;
  focusEpisodeId?: string;
}

/**
 * The theme video (or music) of the details. It fades out as soon as the home comes back, and is
 * gone (and stops) when it has: it is not left on the home while the rest of the movement ends.
 */
function ScenePlayback({ show, children }: { show: boolean; children: ReactNode }) {
  const isMounted = useLingering(show, HOME_TRANSITION.leaveMs);
  if (!isMounted) return null;

  return (
    <div
      style={{
        opacity: show ? 1 : 0,
        transition: `opacity ${HOME_TRANSITION.leaveMs}ms ease-out`,
      }}
    >
      {children}
    </div>
  );
}

/** Episodes and seasons: they come in from below after the info has started to move. */
function SceneLift({
  shown,
  instant,
  blockRef,
  children,
}: {
  shown: boolean;
  instant: boolean;
  blockRef: (block: HTMLDivElement | null) => void;
  children: ReactNode;
}) {
  const [visible, setVisible] = useState(shown && instant);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setVisible(shown));
    return () => window.cancelAnimationFrame(frame);
  }, [shown]);

  const delay = shown ? HOME_TRANSITION.listDelayMs : 0;
  const timing = `${HOME_TRANSITION.listMs}ms ${HOME_TRANSITION.ease} ${delay}ms`;

  return (
    <div
      ref={blockRef}
      className="absolute bottom-0 left-0 z-10 flex w-full flex-col"
      style={{
        gap: INFO_GAP,
        opacity: visible ? 1 : 0,
        transform: visible ? 'none' : 'translateY(6dvh)',
        transition: `opacity ${timing}, transform ${timing}`,
      }}
    >
      {children}
    </div>
  );
}

/** The value from before `hold` became true, for as long as it is. */
function useHeldWhile<T>(value: T, hold: boolean): T {
  const [held, setHeld] = useState(value);
  if (!hold && held !== value) setHeld(value);
  return hold ? held : value;
}

/** The value that was there for `ms`; with `bypass` it is the current one right away. */
function useDebounced<T>(value: T, ms: number, bypass: boolean): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (bypass) {
      setDebounced(value);
      return;
    }
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms, bypass]);

  return bypass ? value : debounced;
}

/**
 * The info rests above what is at the bottom of the scene, and moving to another mode changes that
 * (the list of the home, the episodes, the edge of the screen). Its bottom padding changes at once,
 * and the block is moved back to where it was and then released, with a transform: the compositor
 * does it (a padding animated at every frame was laying the whole block out again).
 *
 * With `isGoingHome` it starts from rest (`returnEase`), and waits in place for the frame in which
 * the content of the block starts to collapse (TransitionReveal): the two pull in opposite
 * directions, and one starting before the other is seen as a jump.
 */
function useBottomShift(
  ref: React.RefObject<HTMLElement | null>,
  bottomPx: number,
  isMoving: boolean,
  isGoingHome: boolean,
) {
  // Where it is seen before the movement: where it rested, or where the last movement was cut
  const restedRef = useRef(bottomPx);
  const movementRef = useRef<Animation | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `ref` is a ref
  useLayoutEffect(() => {
    if (!isMoving) {
      restedRef.current = bottomPx;
      return;
    }
    const element = ref.current;
    const shift = bottomPx - restedRef.current;
    if (!element || Math.abs(shift) < 1) {
      restedRef.current = bottomPx;
      return;
    }

    const movement = element.animate(
      [{ transform: `translateY(${shift}px)` }, { transform: 'translateY(0px)' }],
      {
        duration: HOME_TRANSITION.infoMs,
        easing: isGoingHome ? HOME_TRANSITION.returnEase : HOME_TRANSITION.ease,
      },
    );
    if (isGoingHome) movement.pause();
    movementRef.current = movement;
    return () => {
      // Cut halfway (going back right after coming in): the next one goes on from where this one is.
      // There is no progress once it has finished
      const progress = movement.effect?.getComputedTiming().progress ?? 1;
      restedRef.current = bottomPx - shift * (1 - progress);
      movement.cancel();
      movementRef.current = null;
    };
  }, [bottomPx, isMoving, isGoingHome]);

  // An effect and a frame, exactly as TransitionReveal does
  // biome-ignore lint/correctness/useExhaustiveDependencies: each movement created above is released
  useEffect(() => {
    if (!isMoving || !isGoingHome) return;
    const frame = window.requestAnimationFrame(() => movementRef.current?.play());
    return () => window.cancelAnimationFrame(frame);
  }, [bottomPx, isMoving, isGoingHome]);
}

/** Keeps the height of an element that is placed at the bottom of the scene. */
function useMeasuredHeight() {
  const [height, setHeight] = useState(0);
  const ref = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    setHeight(element.offsetHeight);
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [height, ref] as const;
}

interface SceneBackdropProps {
  mode: SceneMode;
  source: 'home' | 'details';
  /** The mode has just changed, or is still changing. */
  flipping: boolean;
  /** Id of the title of the details, to know if it is the card that is selected. */
  titleId: string | undefined;
  detailsImage: string | undefined;
  isVideoShown: boolean;
  /**
   * Image of the colors of a title with no background, whose details have the colors behind. Not
   * set when they come from the home, where the image that grows is already there.
   */
  colorsOnlySrc: string | undefined;
  /** There is a list of episodes or videos under the info. */
  hasList: boolean;
  children: ReactNode;
}

/**
 * The color, the image and the theme video behind everything. It is the part that follows the card
 * that is focused in the home, so it is the one that subscribes to it (and renders with it).
 */
function SceneBackdrop({
  mode,
  source,
  flipping,
  titleId,
  detailsImage,
  isVideoShown,
  colorsOnlySrc,
  hasList,
  children,
}: SceneBackdropProps) {
  // Deferred: the focus and the scroll of the cards do not wait for this to render, and the
  // renders of the cards that were passed by are dropped when the next one arrives
  const element = useDeferredValue(useHomeSelection((state) => state.element));
  const homeImage = element?.backgroundImage ?? element?.posterImage;
  // The card the details were opened from: it already has the simplified info
  const isSameTitle = !!element && (element.movieId ?? element.seriesId) === titleId;
  const showsColors = mode === 'details' && !!colorsOnlySrc;
  const hasShade = mode === 'details' && (isVideoShown || !showsColors);
  const detailsSrc = showsColors ? undefined : (detailsImage ?? homeImage);
  const imageSrc = source === 'details' ? detailsSrc : homeImage;
  // A different image for the same title (the details of a series have the one of the season)
  // would change in the middle of the movement: the hero keeps the one it had until it ends
  const heldSrc = useHeldWhile(imageSrc, flipping);
  // Moving through the cards quickly changes the image at every one: it waits for the focus to
  // rest a moment. In the movement between the home and the details it is never late
  const heroSrc = useDebounced(heldSrc, HERO_IMAGE_DELAY_MS, mode !== 'home' || flipping);

  return (
    <>
      {/* The color the edges of the image of the home fade into. It stays until the soft left
          edge of the image has gone (then it is not seen), and coming back it is there at
          once, before the image starts to shrink. A video as background keeps it */}
      <div
        className="absolute inset-0"
        style={{
          opacity: mode === 'home' || isVideoShown || showsColors ? 1 : 0,
          transition: gradientTransition(mode === 'home' || showsColors, isVideoShown),
        }}
      >
        <GradientBackground
          imageSrc={colorsOnlySrc ?? (mode === 'home' || isSameTitle ? homeImage : imageSrc)}
          index={0}
        />
      </div>
      {/* One image for both: in the home it is in the top right corner, fading out at its
          edges; in the details it grows to cover the screen, whole and darkened */}
      <HomeHeroImage
        imageSrc={heroSrc}
        whole={mode === 'details'}
        darkness={mode === 'details' ? (showsColors ? COLORS_DARKNESS : DETAILS_DARKNESS) : 0}
        style={{
          // Over the theme video, which it hides until the video is shown
          zIndex: 1,
          transformOrigin: '100% 0',
          transform: mode === 'details' ? `scale(${HERO_GROWN_SCALE})` : 'none',
          // A video as background takes its place
          opacity: mode === 'home' || !isVideoShown ? 1 : 0,
          transition: heroTransition(mode === 'home'),
        }}
      />
      {children}
      {/* Fine grain over the image or the video. It has to be under the shade: blended with it, it
          dissolves the steps that the dark gradient leaves over flat colors (over it, it does not) */}
      <div
        className="backdrop-grain pointer-events-none absolute inset-0 z-[1] transition-opacity duration-500"
        style={{ opacity: hasShade ? GRAIN_OPACITY : 0 }}
      />
      {/* A soft shade behind the info and the list, over the image or the video of the details.
          The colors alone do not need it */}
      <div
        className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-500"
        style={{
          opacity: hasShade ? 1 : 0,
          background: hasList ? INFO_AND_LIST_SHADE : INFO_SHADE,
        }}
      />
    </>
  );
}

interface SceneInfoProps {
  mode: SceneMode;
  source: 'home' | 'details';
  transitioning: boolean;
  isSeries: boolean;
  hasVideoList: boolean;
  titleId: string | undefined;
  /** What the info shows in the details, as the data of the title has it (empty until loaded). */
  titleInfo: DetailsInfoProps;
  /** The video whose progress is shown is loaded: the card no longer stands in for it. */
  isProgressLoaded: boolean;
  isWatched: boolean;
  hideThumbnails: boolean | undefined;
  isVideoPlaying: boolean;
  /** Bottom padding of the info: what decides where it rests. */
  infoBottomPx: number;
  /** The page was opened from a card: the info rises in after its poster has gone. */
  rises: boolean;
  /** Time before the info rises (see card-transition). */
  riseBaseMs: number;
}

/**
 * The info of the title: the same block in the home and in the details. In the home it shows the
 * card that is focused (so it subscribes to it); in the details, the data of the title, and until
 * that is loaded what the card has stands in for it.
 */
function SceneInfo({
  mode,
  source,
  transitioning,
  isSeries,
  hasVideoList,
  titleId,
  titleInfo,
  isProgressLoaded,
  isWatched,
  hideThumbnails,
  isVideoPlaying,
  infoBottomPx,
  rises,
  riseBaseMs,
}: SceneInfoProps) {
  const { t } = useTranslation();
  const wrapperRef = useRef<HTMLDivElement>(null);
  useBottomShift(wrapperRef, infoBottomPx, transitioning, mode === 'home');
  // Deferred: the focus and the scroll of the cards do not wait for this to render, and the
  // renders of the cards that were passed by are dropped when the next one arrives
  const element = useDeferredValue(useHomeSelection((state) => state.element));
  const isSameTitle = !!element && (element.movieId ?? element.seriesId) === titleId;

  const homeDetails = useMemo(
    () => ({
      title: element?.title ?? '',
      // A movie that shows its title next to the logo has it as subtitle
      subtitle:
        element?.movieId && element.logoImage && element.titleWithLogo
          ? element.title
          : (element?.subtitle ?? ''),
      genres: element?.genres.join(', ') ?? '',
      description: element?.overview ?? '',
      // Movies show their logo, when they have one, instead of the title
      logoSrc: element?.movieId ? element.logoImage : undefined,
    }),
    [element],
  );
  const homeInfoItems = useMemo(() => getSelectedInfoItems(element, t), [element, t]);
  const homeShowsLogo = !!element?.movieId && !!element.logoImage;
  const sceneState = useMemo(
    () => ({ mode, transitioning, homeShowsLogo }),
    [mode, transitioning, homeShowsLogo],
  );

  let infoProps: DetailsInfoProps;
  if (source === 'details') {
    infoProps = {
      ...titleInfo,
      infoItems: titleInfo.infoItems?.length || !isSameTitle ? titleInfo.infoItems : homeInfoItems,
      durationInfo: titleInfo.durationInfo ?? (isSameTitle ? element?.duration : undefined),
      // No progress in a loaded video means there is none (watched), not that it is unknown
      timeWatchedInfo:
        isProgressLoaded || !isSameTitle ? titleInfo.timeWatchedInfo : element?.timeWatched,
      customDescription:
        titleInfo.customDescription ?? (isSeries && isSameTitle ? element?.overview : undefined),
    };
    // Going back to the home the format logos are gone at once, as they come at once going to
    // the details: they do not wait for the movement to end
    if (mode === 'home') infoProps = { ...infoProps, mediaFormatBadges: undefined };
  } else {
    infoProps = {
      details: homeDetails,
      infoItems: homeInfoItems,
      durationInfo: element?.duration,
      timeWatchedInfo: element?.timeWatched,
    };
  }

  return (
    <SceneContext.Provider value={sceneState}>
      <div
        ref={wrapperRef}
        className={`description-host ${rises ? 'rise' : ''} ${mode === 'details' && isVideoPlaying ? 'over-video' : ''}`}
        style={{
          width: '100%',
          paddingBottom: infoBottomPx,
          ...(rises ? { ['--rise-delay' as string]: `${riseBaseMs + 40}ms` } : {}),
        }}
      >
        <DetailsInfo
          {...infoProps}
          behaviorOptions={{
            // Home leaves through its own dialog; the scene moves the focus by itself
            enableKeyboardBack: mode === 'details',
            disableInitialFocus: true,
          }}
          displayOptions={{
            isWatched,
            hideThumbnails,
            descriptionMaxWidth: mode === 'details' ? '70dvh' : undefined,
            hideButtons: source === 'home',
            // With a list of episodes or videos, the buttons go under it
            hideActionRow: isSeries || hasVideoList,
            // The buttons are the last thing on the screen
            opensRelatedOnDown: true,
            // With its bottom margin, as tall as the title and episode name of a series
            logoHeight: mode === 'home' ? HOME_LOGO_HEIGHT : undefined,
            showProgressLine: !isSeries,
            isVideoPlaying: mode === 'details' && isVideoPlaying,
            // The list of episodes or videos takes room from the logo
            logoMaxHeight: isSeries || hasVideoList ? '27dvh' : '33dvh',
          }}
        />
      </div>
    </SceneContext.Provider>
  );
}

/**
 * The home and the details of a title (movie or series) are one page: the image, the gradient and
 * the info are the same elements, and only what each mode has of its own comes in or goes out.
 * Going from one to the other is changing the route, and every movement is the elements adapting to
 * the new mode; going back is the same movement the other way.
 */
function TitleScene() {
  const { t } = useTranslation();
  const { movieId, seriesId } = useParams();
  const { state } = useLocation();
  const kind: DetailsKind | undefined = movieId ? 'movie' : seriesId ? 'series' : undefined;
  const mode: SceneMode = kind ? 'details' : 'home';

  // The mode changed: everything is moving, and nothing can be touched meanwhile
  const [lastMode, setLastMode] = useState(mode);
  const [transitioning, setTransitioning] = useState(false);
  // Input comes back before the movement ends: it only blocks keys, the visuals use `transitioning`
  const [inputBlocked, setInputBlocked] = useState(false);
  if (lastMode !== mode) {
    setLastMode(mode);
    setTransitioning(true);
    setInputBlocked(true);
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of mode halfway starts the time again
  useEffect(() => {
    if (!transitioning) return;
    const timer = setTimeout(() => setTransitioning(false), HOME_TRANSITION.totalMs);
    return () => clearTimeout(timer);
  }, [transitioning, mode]);
  useEffect(() => {
    setInputLocked('title-scene', inputBlocked);
    if (!inputBlocked) return;
    const unlockMs =
      mode === 'home' ? HOME_TRANSITION.unlockToHomeMs : HOME_TRANSITION.unlockToDetailsMs;
    const timer = setTimeout(() => setInputBlocked(false), unlockMs);
    return () => clearTimeout(timer);
  }, [inputBlocked, mode]);
  useEffect(() => () => setInputLocked('title-scene', false), []);
  // Development: how many frames the change of mode loses (see shared/debug/perf)
  useEffect(() => {
    if (transitioning) watchFrames(mode === 'details' ? 'home → details' : 'details → home');
  }, [transitioning, mode]);

  // Going back to the home the route no longer has the title: it is kept while it leaves
  const heldRef = useRef<HeldDetails>({});
  if (kind) {
    heldRef.current = {
      kind,
      id: movieId ?? seriesId,
      cachedDetails: state?.cachedDetails,
      libraryType: state?.libraryType,
      collectionId: state?.collectionId,
      numberOfItems: state?.numberOfItems,
      currentSeasonNumber: state?.currentSeasonNumber,
      focusEpisodeId: state?.focusEpisodeId,
    };
  }
  const held: HeldDetails = kind || transitioning ? heldRef.current : {};
  const isSeries = held.kind === 'series';
  const libraryType = held.libraryType ?? (isSeries ? LibraryTypes.SHOWS : LibraryTypes.MOVIES);
  /** What the info shows: the details, from the moment they are asked for until the home is back. */
  const source = mode === 'details' || transitioning ? 'details' : 'home';
  const isFlipping = transitioning || lastMode !== mode;
  // Opened from a card of a library, a collection or the related content: its content rises in
  const isEnteringFromCard = useCardEntering();
  const riseBaseMs = useRiseBase();

  const home = useHomeModel(mode === 'home');
  const subtitleEditorActions = useSubtitleEditorActions();
  const movieModel = useMovieModel(isSeries ? undefined : held.id, held.cachedDetails);
  const seriesModel = useSeriesModel(isSeries ? held.id : undefined, {
    details: held.cachedDetails,
    numberOfItems: held.numberOfItems,
    currentSeasonNumber: held.currentSeasonNumber,
    focusedEpisodeId: held.focusEpisodeId,
  });
  const { movie } = movieModel;
  const { series, selectedSeason, selectedEpisode } = seriesModel;
  const item = isSeries ? series : movie;
  const isLoading = isSeries ? seriesModel.isLoading : movieModel.isLoading;

  // The card that opened the details gave a copy of its data, which can be older than the title (an
  // image changed since the list was loaded): once loaded, the images are those of the title
  const movieBackgroundSrc = movie?.backgroundSrc || held.cachedDetails?.backgroundSrc;
  const detailsImage = isSeries
    ? selectedSeason?.backgroundSrc || held.cachedDetails?.backgroundSrc || series?.coverSrc
    : movieBackgroundSrc || movie?.coverSrc;

  // A title with no background has its colors, not its poster blown up (unless it came from the
  // home, which already shows an image that grows into the page)
  const backgroundSrc = selectedSeason?.backgroundSrc || movieBackgroundSrc;
  const wasInHomeRef = useRef(false);
  if (mode === 'home') wasInHomeRef.current = true;
  const colorsOnlySrc =
    !wasInHomeRef.current && !backgroundSrc && (held.cachedDetails || item)
      ? held.cachedDetails?.coverSrc || item?.coverSrc
      : undefined;
  // Going back to its card the page leaves with the background that it has
  useEffect(() => {
    if (held.kind && held.id && !isLoading) {
      reportPageBackdrop(`${held.kind}:${held.id}`, backgroundSrc);
    }
  }, [held.kind, held.id, backgroundSrc, isLoading]);

  // Once shown, the list of the home stays mounted (hidden) while the details are on screen:
  // mounting all its cards when going back took the first frames of the movement
  const isListMounted = wasInHomeRef.current;
  const isListAway = mode === 'details' && !transitioning;
  const [isListShown, setIsListShown] = useState(mode === 'home' && !transitioning);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsListShown(mode === 'home'));
    return () => window.cancelAnimationFrame(frame);
  }, [mode]);

  // A movie made of several videos lists them, as a series does with its episodes
  const videoCount = isSeries ? 0 : movie ? movieModel.videos.length : (held.numberOfItems ?? 0);
  const hasVideoList = videoCount > 1;

  // The info rests above what is at the bottom of the scene: the list of the home, the episodes
  // of a series (or videos of a movie) or just the edge of the screen. It moves between them by its own bottom padding
  const [listHeight, listRef] = useMeasuredHeight();
  const [episodesHeight, episodesRef] = useMeasuredHeight();
  const isEpisodesMounted = source === 'details' && isSeries && !seriesModel.isDescriptionExpanded;
  const isVideoListMounted =
    source === 'details' && hasVideoList && !movieModel.isDescriptionExpanded;
  const gapPx = useMemo(
    () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16,
    [],
  );
  let infoBottomPx = window.innerHeight * 0.04;
  if (mode === 'home') infoBottomPx = listHeight + gapPx;
  else if (isSeries || hasVideoList) infoBottomPx = episodesHeight + gapPx;

  // Focus: the play button, the episode or the video of the details, or the card the user opened
  const selectedEpisodeId = selectedEpisode?.id;
  const listedVideoId = hasVideoList ? movieModel.selectedVideo?.id : undefined;
  const { focusSelectedCard } = home;
  useEffect(() => {
    // Focus is set when input comes back, not when the movement ends: the user may already have moved
    if (inputBlocked) return;
    const frame = window.requestAnimationFrame(() => {
      if (mode === 'home') focusSelectedCard();
      else if (isSeries) setFocus(selectedEpisodeId ?? NavigationFocusKeys.details.playButton);
      else setFocus(listedVideoId ?? NavigationFocusKeys.details.playButton);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [mode, inputBlocked, isSeries, selectedEpisodeId, listedVideoId, focusSelectedCard]);

  if (mode === 'home' && home.isLoading) {
    return <Loading />;
  }

  if (mode === 'home' && (!home.continueWatching || home.continueWatching.length === 0)) {
    return (
      <Page justify="center" align="center">
        <Title>No tienes contenido en progreso</Title>
        <Subtitle>Empieza a ver algo para que aparezca aquí</Subtitle>
      </Page>
    );
  }

  if (mode === 'details' && !isLoading && !item && !transitioning) {
    return <span>{isSeries ? 'Series not found' : 'Movie not found'}</span>;
  }

  // What the info shows and does, for each kind of title
  let titleInfo: DetailsInfoProps;
  if (isSeries) {
    const episodeVideo = seriesModel.episodeForTrackInfo?.video;
    titleInfo = {
      // The rating is the one of the episode on screen, not the one of the series
      details: held.cachedDetails && {
        ...held.cachedDetails,
        ...(series && { logoSrc: series.logoSrc ?? '' }),
        score: selectedEpisode?.score,
        imdbScore: undefined,
      },
      subtitle: selectedEpisode?.name,
      isExpandedImageLandscape: true,
      expandedTitle: selectedEpisode?.name ?? held.cachedDetails?.title,
      expandedImageSrc: selectedEpisode?.video.imgSrc ?? selectedSeason?.backgroundSrc,
      cast: series?.cast,
      video: episodeVideo,
      downloadKeys: selectedEpisode?.video?.id ? [videoKey(selectedEpisode.video.id)] : undefined,
      credits: [
        { labelKey: 'directedBy', names: selectedEpisode?.directedBy },
        { labelKey: 'writtenBy', names: selectedEpisode?.writtenBy },
        { labelKey: 'musicBy', names: series?.musicComposer },
        { labelKey: 'studios', names: series?.productionStudios },
        { labelKey: 'createdBy', names: series?.creator },
      ],
      onDescriptionExpandedChange: seriesModel.setIsDescriptionExpanded,
      infoItems: selectedEpisode ? seriesModel.infoItems : undefined,
      durationInfo: seriesModel.episodeProgress?.duration,
      timeWatchedInfo: seriesModel.episodeProgress?.timeWatched,
      videoInfo: episodeVideo?.videoTracks?.[0]?.displayTitle,
      audioInfo: seriesModel.episodeAudioInfo,
      subtitleInfo: seriesModel.episodeSubtitleInfo,
      handlePlay: seriesModel.handlePlay,
      playLabel: seriesModel.playLabel,
      handlePlayFromStart: seriesModel.handlePlayFromStart,
      handleMarkWatched: seriesModel.handleMarkWatched,
      handleToggleHideThumbnails: seriesModel.handleToggleHideThumbnails,
      moreInfoRequest: seriesModel.moreInfoRequest,
      handleMoreOptions: () => seriesModel.setIsOptionsOpen(true),
      customDescription: selectedEpisode?.overview,
    };
  } else {
    const progress = movieModel.progress;
    // The card that opened the details gave a copy of its data, which can be older than the movie
    // (a logo changed since the list was loaded): the logo is the one the movie has now
    const movieDetails =
      held.cachedDetails && movie
        ? { ...held.cachedDetails, logoSrc: movie.logoSrc ?? '' }
        : held.cachedDetails;
    titleInfo = {
      details: movieDetails,
      // With a logo, the title can go next to it, as the episode title does in a series
      subtitle:
        [
          movie?.titleWithLogo && movieDetails?.logoSrc
            ? (movieDetails.title ?? movie.name)
            : undefined,
          hasVideoList && movieModel.selectedVideo
            ? getVideoName(movieModel.selectedVideo)
            : undefined,
        ]
          .filter(Boolean)
          .join(' · ') || undefined,
      expandedImageSrc: held.cachedDetails?.coverSrc ?? movie?.coverSrc,
      expandedTitle: held.cachedDetails?.title ?? movie?.name,
      cast: movie?.cast,
      video: movieModel.effectiveVideo ?? undefined,
      downloadKeys: movieModel.selectedVideo ? [videoKey(movieModel.selectedVideo.id)] : undefined,
      credits: [
        { labelKey: 'directedBy', names: movie?.directedBy },
        { labelKey: 'writtenBy', names: movie?.writtenBy },
        { labelKey: 'musicBy', names: movie?.musicComposer },
        { labelKey: 'studios', names: movie?.productionStudios },
        { labelKey: 'createdBy', names: movie?.creator },
      ],
      infoItems: movieModel.infoItems,
      onDescriptionExpandedChange: movieModel.setIsDescriptionExpanded,
      durationInfo: progress?.duration,
      timeWatchedInfo: progress?.timeWatched,
      audioInfo: movieModel.audioInfo,
      subtitleInfo: movieModel.subtitleInfo,
      videoInfo: movieModel.effectiveVideo?.videoTracks?.[0]?.displayTitle,
      mediaFormatBadges: movieModel.mediaFormatBadges,
      handlePlay: movieModel.handlePlay,
      handlePlayFromStart: movieModel.handlePlayFromStart,
      handleMarkWatched: movieModel.handleMarkWatched,
      moreInfoRequest: movieModel.moreInfoRequest,
      handleMoreOptions: () => movieModel.setIsOptionsOpen(true),
    };
  }

  const isBackgroundVideoVisible = isSeries
    ? seriesModel.isBackgroundVideoVisible
    : movieModel.isBackgroundVideoVisible;

  // Under the list of episodes or videos, at the height where the buttons of a movie rest
  const actionRow = (
    <>
      <div
        className={`action-row-host w-full px-16 pt-3 ${mode === 'details' && isBackgroundVideoVisible ? 'over-video' : ''}`}
      >
        <DetailsActionRow
          {...titleInfo}
          isWatched={isSeries ? seriesModel.isWatched : movieModel.isWatched}
          hideThumbnails={isSeries ? seriesModel.hideThumbnails : undefined}
          opensRelatedOnDown
        />
      </div>
      <div className="h-[2dvh] w-full shrink-0" />
    </>
  );

  const setBackgroundVideoVisible = isSeries
    ? seriesModel.setIsBackgroundVideoVisible
    : movieModel.setIsBackgroundVideoVisible;
  const playbackIds = isSeries ? [selectedSeason?.id, series?.id] : [movie?.id];
  const collectionId =
    source === 'details' ? (held.collectionId ?? item?.collectionId ?? undefined) : undefined;

  return (
    <PerfProfiler id="title-scene">
      <DetailsWithRelatedContent
        collectionId={collectionId}
        currentItemId={item?.id}
        currentItemType={isSeries ? 'series' : 'movie'}
        libraryType={libraryType}
        isFocusBoundary={mode === 'details'}
        backgroundSrc={colorsOnlySrc ? undefined : detailsImage}
        background={
          <SceneBackdrop
            mode={mode}
            source={source}
            flipping={isFlipping}
            titleId={held.id}
            detailsImage={detailsImage}
            isVideoShown={isBackgroundVideoVisible}
            colorsOnlySrc={colorsOnlySrc}
            hasList={isSeries || hasVideoList}
          >
            <ScenePlayback show={mode === 'details'}>
              {!!item?.id && (
                // One per title: another one must not inherit what the last one was doing
                <DetailsBackgroundPlayback
                  key={item.id}
                  active={mode === 'details'}
                  audioLocalIds={playbackIds}
                  videoLocalIds={playbackIds}
                  isVideoFullScreen={!isSeries}
                  onVideoVisibilityChange={setBackgroundVideoVisible}
                />
              )}
            </ScenePlayback>
          </SceneBackdrop>
        }
      >
        <Page justify="end" padding="0" fullScreen>
          <SceneInfo
            mode={mode}
            source={source}
            transitioning={transitioning}
            isSeries={isSeries}
            hasVideoList={hasVideoList}
            titleId={held.id}
            titleInfo={titleInfo}
            isProgressLoaded={isSeries ? !!selectedEpisode : !!movieModel.selectedVideo}
            isWatched={isSeries ? seriesModel.isWatched : movieModel.isWatched}
            hideThumbnails={isSeries ? seriesModel.hideThumbnails : undefined}
            isVideoPlaying={isBackgroundVideoVisible}
            infoBottomPx={infoBottomPx}
            rises={isEnteringFromCard && mode === 'details' && !transitioning}
            riseBaseMs={riseBaseMs}
          />
        </Page>

        {isListMounted && home.continueWatching && (
          <div
            ref={listRef}
            className="absolute bottom-0 left-0 z-10 w-full"
            style={{ visibility: isListAway ? 'hidden' : undefined }}
          >
            <ContinueWatchingContent
              continueWatching={home.continueWatching}
              hidden={!isListShown}
            />
          </div>
        )}

        {isEpisodesMounted && (
          <SceneLift
            shown={mode === 'details'}
            instant={!transitioning && !isEnteringFromCard}
            blockRef={episodesRef}
          >
            <SeasonSelector
              seasons={series?.seasons ?? []}
              onSelectSeason={(season) => {
                seriesModel.setSeasonForNavigation(seriesModel.navigationKey, season.id);
                seriesModel.dispatchSelection({ type: 'set-season', season });
              }}
              selectedSeasonId={selectedSeason?.id}
              isVideoPlaying={mode === 'details' && isBackgroundVideoVisible}
            />
            <EpisodesList
              selectedSeason={selectedSeason}
              selectedEpisode={selectedEpisode}
              selectEpisode={seriesModel.handleSelectEpisode}
              isRestoringFocus={seriesModel.isRestoringEpisodeFocus}
              isLoading={seriesModel.isLoading || !selectedSeason}
              skeletonCount={held.numberOfItems ?? MAX_SKELETON_COUNT}
              hideThumbnails={seriesModel.hideThumbnails}
              hasSeasonList={(series?.seasons?.length ?? 0) > 1}
            />
            {actionRow}
          </SceneLift>
        )}

        {isVideoListMounted && (
          <SceneLift
            shown={mode === 'details'}
            instant={!transitioning && !isEnteringFromCard}
            blockRef={episodesRef}
          >
            {movie ? (
              <MovieVideosList
                key={movie.id}
                videos={movieModel.videos}
                selectedVideoId={movieModel.selectedVideo?.id}
                selectVideo={movieModel.selectVideo}
              />
            ) : (
              <VideoRowSkeleton count={videoCount} />
            )}
            {actionRow}
          </SceneLift>
        )}

        {!isSeries && movieModel.isOptionsOpen && (
          <DetailsOptionsMenu
            title={held.cachedDetails?.title ?? movie?.name}
            video={movieModel.effectiveVideo}
            preferences={{
              preferAudioLan: movieModel.library?.preferAudioLan ?? '',
              preferSubLan: movieModel.library?.preferSubLan ?? '',
              subsMode: movieModel.library?.subsMode ?? 'autoSubs',
            }}
            actions={[
              ...movieActions(movie, movieModel.effectiveVideo).map(({ label, run }) => ({
                label,
                run: async () => run(),
              })),
              ...subtitleEditorActions(movieModel.effectiveVideo, movie?.name),
            ]}
            onShowMoreInfo={() => movieModel.setMoreInfoRequest((request) => request + 1)}
            onVideoChange={(video) =>
              movieModel.setResolvedVideoData((prev) => new Map(prev).set(video.id, video))
            }
            onClose={() => movieModel.setIsOptionsOpen(false)}
          />
        )}

        {isSeries && seriesModel.isOptionsOpen && (
          <DetailsOptionsMenu
            title={selectedEpisode?.name}
            video={seriesModel.episodeForTrackInfo?.video}
            preferences={{
              preferAudioLan: seriesModel.trackPreferences.preferAudioLan ?? '',
              preferSubLan: seriesModel.trackPreferences.preferSubLan ?? '',
              subsMode: seriesModel.trackPreferences.subsMode ?? 'autoSubs',
            }}
            actions={[
              {
                label: translate('markSeasonWatched'),
                run: () => seriesModel.refreshAfterMarking(seriesModel.markSeasonWatched),
              },
              {
                label: translate('markSeriesWatched'),
                run: () => seriesModel.refreshAfterMarking(seriesModel.markSeriesWatched),
              },
              ...seriesActions(
                series,
                selectedSeason ?? undefined,
                selectedEpisode ?? undefined,
              ).map(({ label, run }) => ({ label, run: async () => run() })),
              ...subtitleEditorActions(
                seriesModel.episodeForTrackInfo?.video,
                selectedEpisode?.name,
              ),
            ]}
            onShowMoreInfo={() => seriesModel.setMoreInfoRequest((request) => request + 1)}
            onVideoChange={(video) =>
              seriesModel.setResolvedVideoData((prev) => new Map(prev).set(video.id, video))
            }
            onClose={() => seriesModel.setIsOptionsOpen(false)}
          />
        )}

        {mode === 'home' && (
          <AppAlertDialog
            open={home.isExitDialogOpen}
            title={t('exitAppTitle')}
            primaryAction={{ label: t('exitButton'), onPress: home.confirmExit }}
            secondaryAction={{ label: t('cancelButton'), onPress: home.cancelExit }}
          />
        )}

        {/* Nothing can be clicked while the page changes */}
        {transitioning && <div className="fixed inset-0 z-9999" />}
      </DetailsWithRelatedContent>
    </PerfProfiler>
  );
}

export default TitleScene;
