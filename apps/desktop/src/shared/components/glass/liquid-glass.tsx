import { useEffect, useId, useRef, useState } from 'react';
import { drawRefractionMap } from './refraction-map';

// Only Chromium (WebView2, on Windows) runs an SVG filter on what is behind an element. WebKit
// (macOS) keeps the blurred glass of the `liquid-glass` class.
const canRefract = /Chrome\//.test(navigator.userAgent);

/** Of the height of the screen, as the rest of the interface */
const BEZEL = 0.044;
/** How far in the edge looks, in bezels */
const REFRACTION = 1.5;

interface Refraction {
  /** New for every map: Chromium keeps the old filter when only its contents change */
  id: string;
  width: number;
  height: number;
  map: string;
  shift: number;
}

/**
 * Bends what is seen through the edges of its parent, as a pane of thick glass does. The parent
 * needs the `liquid-glass` class (global.css), which has the rest of the look.
 */
export default function LiquidGlass() {
  const prefix = `liquid-glass-${useId().replace(/\W/g, '')}`;
  const ref = useRef<SVGSVGElement>(null);
  const [refraction, setRefraction] = useState<Refraction | null>(null);

  useEffect(() => {
    const pane = ref.current?.parentElement;
    if (!pane || !canRefract) return;
    let latest = 0;

    const update = async () => {
      const { offsetWidth: width, offsetHeight: height } = pane;
      if (width === 0 || height === 0) return;
      latest += 1;
      const current = latest;
      const bezel = Math.min(window.innerHeight * BEZEL, width / 2, height / 2);
      const radius = Number.parseFloat(getComputedStyle(pane).borderTopLeftRadius) || 0;
      const map = drawRefractionMap({ width, height, radius, bezel });
      if (!map) return;

      // A map that is not decoded yet shifts the whole picture for a frame
      const image = new Image();
      image.src = map;
      await image.decode().catch(() => undefined);
      if (current === latest) {
        setRefraction({
          id: `${prefix}-${current}`,
          width,
          height,
          map,
          shift: bezel * REFRACTION,
        });
      }
    };

    const observer = new ResizeObserver(() => void update());
    observer.observe(pane, { box: 'border-box' });
    return () => {
      latest = -1;
      observer.disconnect();
    };
  }, [prefix]);

  const filterId = refraction?.id;
  useEffect(() => {
    const pane = ref.current?.parentElement;
    if (!pane || !filterId) return;
    pane.style.backdropFilter = `blur(var(--glass-blur)) url("#${filterId}") saturate(1.6)`;
    return () => {
      pane.style.backdropFilter = '';
    };
  }, [filterId]);

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}
    >
      {!!refraction && (
        <filter
          id={refraction.id}
          colorInterpolationFilters="sRGB"
          filterUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={refraction.width}
          height={refraction.height}
        >
          <feImage
            href={refraction.map}
            x="0"
            y="0"
            width={refraction.width}
            height={refraction.height}
            preserveAspectRatio="none"
            result="map"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="map"
            // The map goes from -1 to 1, and the filter takes half of the scale to each side
            scale={refraction.shift * 2}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      )}
    </svg>
  );
}
