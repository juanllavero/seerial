import { memo, useEffect, useReducer } from 'react';
import { useFreshImage } from '@/shared/images/image-freshness';
import { isImageLoaded, markImageLoaded } from '@/shared/images/image-preload';
import { useImagesRevision } from '@/shared/images/image-revision';
import { getBackdropSize, getImageSrc } from '@/shared/images/image-source';
import './background-image.css';

interface BackgroundImageProps {
  imageSrc: string | undefined;
  index?: number;
}

interface BackgroundImageState {
  currentSrc: string | null;
  nextSrc: string | null;
  showNext: boolean;
}

type BackgroundImageAction =
  | { type: 'source-changed'; resolvedSrc: string | undefined }
  | { type: 'reveal-next' }
  | { type: 'commit-next' }
  | { type: 'reset' };

const INITIAL_BACKGROUND_IMAGE_STATE: BackgroundImageState = {
  currentSrc: null,
  nextSrc: null,
  showNext: false,
};

function backgroundImageReducer(
  state: BackgroundImageState,
  action: BackgroundImageAction,
): BackgroundImageState {
  switch (action.type) {
    case 'source-changed':
      if (!action.resolvedSrc) {
        return INITIAL_BACKGROUND_IMAGE_STATE;
      }

      if (!state.currentSrc) {
        return {
          ...state,
          nextSrc: action.resolvedSrc,
        };
      }

      if (action.resolvedSrc !== (state.nextSrc ?? state.currentSrc)) {
        return {
          ...state,
          showNext: false,
          nextSrc: action.resolvedSrc,
        };
      }

      return state;
    case 'reveal-next':
      return {
        ...state,
        showNext: true,
      };
    case 'commit-next':
      return {
        currentSrc: state.nextSrc,
        nextSrc: null,
        showNext: false,
      };
    case 'reset':
      return INITIAL_BACKGROUND_IMAGE_STATE;
    default:
      return state;
  }
}

function BackgroundImage({ imageSrc, index = 1 }: BackgroundImageProps) {
  useImagesRevision();
  const resolvedSrc = getImageSrc(imageSrc, { tmdbSize: getBackdropSize() });
  useFreshImage(resolvedSrc);

  // A preloaded background is there from the first frame, with no fade of its own
  const [backgroundState, dispatchBackgroundState] = useReducer(
    backgroundImageReducer,
    resolvedSrc,
    (src) =>
      src && isImageLoaded(src)
        ? { ...INITIAL_BACKGROUND_IMAGE_STATE, currentSrc: src }
        : INITIAL_BACKGROUND_IMAGE_STATE,
  );
  const { currentSrc, nextSrc, showNext } = backgroundState;

  useEffect(() => {
    dispatchBackgroundState({ type: 'source-changed', resolvedSrc });
  }, [resolvedSrc]);

  const handleNextLoaded = () => {
    if (nextSrc) markImageLoaded(nextSrc);
    dispatchBackgroundState({ type: 'reveal-next' });
  };

  const handleFadeInComplete = (e: React.TransitionEvent) => {
    if (e.propertyName !== 'opacity' || !showNext) return;
    dispatchBackgroundState({ type: 'commit-next' });
  };

  const imgStyle: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    filter: 'brightness(0.2)',
  };

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ zIndex: index }}>
      {currentSrc && (
        <img
          src={currentSrc}
          alt=""
          draggable={false}
          decoding="async"
          style={{ ...imgStyle, opacity: 1 }}
        />
      )}

      {nextSrc && (
        <img
          src={nextSrc}
          alt=""
          draggable={false}
          decoding="async"
          onLoad={handleNextLoaded}
          onTransitionEnd={handleFadeInComplete}
          style={{
            ...imgStyle,
            opacity: showNext ? 1 : 0,
            transition: 'opacity 700ms ease-in-out',
          }}
        />
      )}
      {/* <div className="noise" /> */}
      <div className="dark-overlay" />
    </div>
  );
}

export default memo(BackgroundImage);
