import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import { memo } from 'react';

const NOW_PLAYING_BAR_ANIMATION = [0.35, 1, 0.55, 0.85, 0.35];

function AnimatedSoundBars({
  isPlaying,
  isSelected = false,
  translate = true,
  inline = false,
}: {
  isPlaying: boolean;
  isSelected?: boolean;
  translate?: boolean;
  /**
   * Takes its own room, in the flow, to the left of what follows it (its width grows as it comes in
   * and shrinks as it goes), instead of floating outside of it.
   */
  inline?: boolean;
}) {
  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence initial={true}>
        {!!isPlaying && (
          <m.div
            key="now-playing-bars"
            initial={inline ? { opacity: 0, width: 0, marginRight: 0 } : { opacity: 0, x: 6 }}
            animate={
              inline ? { opacity: 1, width: 'auto', marginRight: '1.4vh' } : { opacity: 1, x: 0 }
            }
            exit={inline ? { opacity: 0, width: 0, marginRight: 0 } : { opacity: 0, x: 6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className={
              inline
                ? 'pointer-events-none shrink-0 overflow-hidden'
                : `pointer-events-none top-1/2 right-full -translate-y-1/2 ${translate ? 'mr-[1.4vh] absolute' : 'translate-y-1'}`
            }
          >
            <div className="pointer-events-none flex h-[2.2vh] items-end gap-[0.25vh]">
              {[0, 0.18, 0.36, 0.54].map((delay) => (
                <m.span
                  key={`now-playing-bar-${delay}`}
                  className="w-[0.36vh] rounded-none"
                  style={{
                    height: '100%',
                    transformOrigin: 'bottom',
                    backgroundColor: isSelected ? 'black' : 'white',
                  }}
                  animate={{
                    scaleY: NOW_PLAYING_BAR_ANIMATION,
                  }}
                  transition={{
                    duration: 1.1,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: 'easeInOut',
                    delay,
                  }}
                />
              ))}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}

export default memo(AnimatedSoundBars);
