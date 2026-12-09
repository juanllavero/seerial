import Image from '@/shared/components/ui/image';
import { getHeroSize } from '@/shared/images/image-source';
import { HOME_TRANSITION } from '@/shared/transitions/home-to-details';

/** The edges of the image of the home, which are faded out with a mask of three layers. */
const FADE = 0.8;
/** Width of the soft left edge that goes away in the details (of the image). */
const LEFT_EDGE_FADE = 0.15;
/** Opacity of the image in the home. */
const HOME_OPACITY = 0.7;

const MASK_IMAGE = `
  linear-gradient(to right, transparent 0%, black ${FADE * 100}%),
  linear-gradient(to top, transparent 0%, black ${FADE * 100}%),
  linear-gradient(to right, transparent 0%, black ${LEFT_EDGE_FADE * 100}%)`;

const LEFT_EDGE_SIZE = `${100 / (1 - LEFT_EDGE_FADE)}%`;

/**
 * The mask is on each image and does not change while the focus moves from card to card: what is
 * animated then is the opacity of the group above it, which the compositor does with no work. (On
 * the container, or with it changing at every frame, the mask had to be redone and the composition
 * of the layers took 200 ms.)
 *
 * Its three layers are intersected. The first two (to the left and to the bottom) go away in the
 * details by making them bigger than the picture, anchored to the top right corner, so only their
 * opaque end is left over it (`mask-size`). The third is the soft left edge, a layer a little wider
 * than the picture that slides out of it (`mask-position`): another property, to have its own time.
 */
function imageStyle(whole: boolean): React.CSSProperties {
  const size = whole
    ? `500% 100%, 100% 500%, ${LEFT_EDGE_SIZE} 100%`
    : `100% 100%, 100% 100%, ${LEFT_EDGE_SIZE} 100%`;
  const position = whole ? 'right top, right top, right top' : 'right top, right top, left top';
  // Going to the details the soft edge goes near the end; coming back it is there at once, and the
  // image waits for the color behind it
  const delay = whole ? 0 : HOME_TRANSITION.gradientLeadMs;
  const sizeTiming = `${HOME_TRANSITION.heroMs}ms ${HOME_TRANSITION.ease} ${delay}ms`;
  const positionTiming = whole
    ? `${HOME_TRANSITION.edgeFadeOutMs}ms ease-in-out ${HOME_TRANSITION.edgeFadeOutDelayMs}ms`
    : `${HOME_TRANSITION.edgeFadeInMs}ms ease-out`;

  return {
    // Dimmed in the home, whole in the details
    opacity: whole ? 1 : HOME_OPACITY,
    maskImage: MASK_IMAGE,
    maskSize: size,
    maskPosition: position,
    maskRepeat: 'no-repeat',
    maskComposite: 'intersect',
    WebkitMaskImage: MASK_IMAGE,
    WebkitMaskSize: size,
    WebkitMaskPosition: position,
    WebkitMaskRepeat: 'no-repeat',
    WebkitMaskComposite: 'source-in',
    transition: [
      `opacity ${HOME_TRANSITION.heroMs}ms ${HOME_TRANSITION.ease} ${delay}ms`,
      `mask-size ${sizeTiming}`,
      `-webkit-mask-size ${sizeTiming}`,
      `mask-position ${positionTiming}`,
      `-webkit-mask-position ${positionTiming}`,
    ].join(', '),
  };
}

interface HeroImageProps {
  imageSrc?: string;
  /** Whole instead of fading out at its edges (the details, where it covers the screen). */
  whole?: boolean;
}

/** The image of the home. */
function HeroImage({ imageSrc, whole = false }: HeroImageProps) {
  return (
    <Image
      url={imageSrc}
      height="70vh"
      width="70vw"
      aspectRatio="2/3"
      showSkeleton={false}
      tmdbSize={getHeroSize()}
      eager
      style={imageStyle(whole)}
    />
  );
}

export default HeroImage;
