import { useEffect, useState } from 'react';
import { coverScaleOverCard } from '@/shared/transitions/card-transition';

/** The `rounded-*` classes of the card roundness setting, in rem (the sizes of Tailwind). */
const ROUNDNESS_REM: Record<string, number> = {
  'rounded-none': 0,
  'rounded-sm': 0.25,
  'rounded-md': 0.375,
  'rounded-lg': 0.5,
  'rounded-xl': 0.75,
  'rounded-2xl': 1,
  'rounded-3xl': 1.5,
};

/** A card of this width is the reference when no card has opened the page (a typical grid). */
const FALLBACK_CARD_VH = 0.3;

/**
 * Border radius of a cover that is `coverVh` of the screen tall (and wide), with the corners of the
 * cards in the same proportion. The same radius on a much bigger picture looks squarer, and the
 * poster of a card that opens a page is already scaled up with its corners while it flies there.
 */
export function useCoverRadius(cardRoundness: string, coverVh: number): string {
  const [screenHeight, setScreenHeight] = useState(window.innerHeight);

  useEffect(() => {
    const update = () => setScreenHeight(window.innerHeight);
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const rem = ROUNDNESS_REM[cardRoundness] ?? 0;
  const coverWidth = (screenHeight * coverVh) / 100;
  const knownScale = coverScaleOverCard(coverWidth);
  const scale = knownScale > 1 ? knownScale : coverWidth / (screenHeight * FALLBACK_CARD_VH);

  return `${rem * scale}rem`;
}
