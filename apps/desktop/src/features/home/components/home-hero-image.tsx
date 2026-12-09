import { AnimatePresence, domAnimation, LazyMotion, m, useReducedMotion } from 'framer-motion';
import HeroImage from './hero-image';

interface HomeHeroImageProps {
  imageSrc?: string;
  /** Applied to the container, which is what the scene moves, fades and darkens. */
  style?: React.CSSProperties;
  /** Whole instead of fading out at its edges (the details, where it covers the screen). */
  whole?: boolean;
}

function HomeHeroImage({ imageSrc, style, whole = false }: HomeHeroImageProps) {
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
    </div>
  );
}

export default HomeHeroImage;
