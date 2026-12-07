import { type CSSProperties, memo, useLayoutEffect, useRef, useState } from 'react';

/** Scroll speed, in px per second */
const SPEED = 55;
/** Space between the end of the text and its next copy, in em */
const GAP_EM = 3;

interface Scroll {
  /** Width of one cycle: the text and the gap */
  distance: number;
  gap: number;
}

/**
 * Text on one line. When it does not fit it scrolls from right to left in a loop (it goes out on
 * the left and comes in again on the right), instead of being cut with "...".
 * Text is in divs: a global rule colours every span.
 */
function MarqueeText({ text, className = '' }: { text: string; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState<Scroll | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const content = textRef.current;
    if (!container || !content) return;

    const measure = () => {
      const fits = content.offsetWidth <= container.clientWidth + 1;
      if (fits) {
        setScroll(null);
        return;
      }

      const gap = parseFloat(getComputedStyle(content).fontSize) * GAP_EM;
      setScroll((current) =>
        current && current.gap === gap && current.distance === content.offsetWidth + gap
          ? current
          : { distance: content.offsetWidth + gap, gap },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const trackStyle: CSSProperties | undefined = scroll
    ? ({
        '--marquee-distance': `-${scroll.distance}px`,
        '--marquee-duration': `${Math.max(6, scroll.distance / SPEED)}s`,
      } as CSSProperties)
    : undefined;

  return (
    <div
      ref={containerRef}
      className="max-w-full min-w-0 overflow-hidden whitespace-nowrap"
      style={
        scroll
          ? {
              maskImage:
                'linear-gradient(to right, transparent, black 5%, black 95%, transparent)',
            }
          : undefined
      }
      title={scroll ? text : undefined}
    >
      <div className={`flex w-max ${scroll ? 'marquee-track' : ''}`} style={trackStyle}>
        <div ref={textRef} className={`shrink-0 ${className}`}>
          {text}
        </div>
        {!!scroll && (
          <>
            <div className="shrink-0" style={{ width: scroll.gap }} aria-hidden />
            <div className={`shrink-0 ${className}`} aria-hidden>
              {text}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default memo(MarqueeText);
