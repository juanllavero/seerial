import type { CSSProperties } from 'react';

const STEPS = 24;

/** From nothing (0) to all (1) along the fade. */
type FadeCurve = (progress: number) => number;

/** Leaves both ends softly: for the edge of a picture. */
const sCurve: FadeCurve = (progress) => progress * progress * (3 - 2 * progress);

/** As light does: it drops at once and then goes on, fainter and fainter, with no visible end. */
export const lightFalloff: FadeCurve = (progress) => progress ** 2.4;

/** Many stops along the curve: with a few of them, each change of slope shows as a line. */
function fadeStops(fromPercent: number, toPercent: number, curve: FadeCurve): string[] {
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const progress = step / STEPS;
    const position = fromPercent + (toPercent - fromPercent) * progress;
    return `rgb(0 0 0 / ${(curve(progress) * 100).toFixed(2)}%) ${position.toFixed(2)}%`;
  });
}

/** Fades the four edges, each pair alike. In % of the width (sides) and height (top and bottom). */
export function edgeFadeMask(
  sidesPercent: number,
  endsPercent: number,
  curve: FadeCurve = sCurve,
): CSSProperties {
  const pair = (side: 'right' | 'bottom', percent: number) => {
    const start = fadeStops(0, percent, curve);
    const end = fadeStops(100, 100 - percent, curve).reverse();
    return `linear-gradient(to ${side}, ${[...start, ...end].join(', ')})`;
  };
  const maskImage = `${pair('right', sidesPercent)}, ${pair('bottom', endsPercent)}`;
  // Only what both gradients let through is seen
  return {
    maskImage,
    maskComposite: 'intersect',
    WebkitMaskImage: maskImage,
    WebkitMaskComposite: 'source-in',
  };
}
