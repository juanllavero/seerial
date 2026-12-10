import { AnimatePresence, domAnimation, LazyMotion, m, useReducedMotion } from 'framer-motion';
import { HOME_TRANSITION } from '@/shared/transitions/home-to-details';
import HeroImage from './hero-image';

interface HomeHeroImageProps {
  imageSrc?: string;
  /** Applied to the container, which is what the scene moves, fades and darkens. */
  style?: React.CSSProperties;
  /** Whole instead of fading out at its edges (the details, where it covers the screen). */
  whole?: boolean;
  /** Darkens the image (the details): a veil over it, not a filter, which WebKit paints slowly. */
  darkness?: number;
}

function HomeHeroImage({ imageSrc, style, whole = false, darkness = 0 }: HomeHeroImageProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      data-home-hero
      style={style}
      className="pointer-events-none absolute top-0 right-0 z-0 h-[70vh] w-[70vw] overflow-hidden"
    >
      <LazyMotion features={domAnimation}>
        <AnimatePresence mode="sync" initial={false}>
          {imageSrc ? (
            <m.div
              key={imageSrc}
              className="absolute inset-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0.05 : 0.35,
                ease: 'easeOut',
              }}
            >
              <HeroImage imageSrc={imageSrc} whole={whole} />
            </m.div>
          ) : null}
        </AnimatePresence>
      </LazyMotion>
      <div
        className="absolute inset-0 bg-black"
        style={{
          opacity: darkness,
          // Coming back it waits for the color behind the image, like the image itself
          transition: `opacity ${HOME_TRANSITION.heroMs}ms ${HOME_TRANSITION.ease} ${darkness === 0 ? HOME_TRANSITION.gradientLeadMs : 0}ms`,
        }}
      />
    </div>
  );
}

export default HomeHeroImage;
