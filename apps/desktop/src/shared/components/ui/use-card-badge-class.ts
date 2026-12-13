import { shallow } from 'zustand/shallow';
import { useSettingsStore } from '@/shared/stores';
import { cn } from '@/shared/utils/tailwind';

/**
 * Attached to the edge, only the inner corner of the badge is rounded: the corner of the card is cut
 * by the card itself. The badge sticks 1px out of it, so it reaches the edge.
 */
const CORNERS = {
  topRight: { attached: '-top-px -right-px rounded-tl-none rounded-tr-none rounded-br-none' },
  bottomLeft: { attached: '-bottom-px -left-px rounded-tl-none rounded-bl-none rounded-br-none' },
};

/**
 * Position and roundness of a badge in a corner of a card. `separated` is where it goes when it is
 * not attached to the edge.
 */
export function useCardBadgeClass(corner: keyof typeof CORNERS, separated: string): string {
  const { cardRoundness, attachedBadges } = useSettingsStore(
    (state) => ({
      cardRoundness: state.settings.cardRoundness,
      attachedBadges: state.settings.attachedBadges,
    }),
    shallow,
  );

  return cn('absolute', cardRoundness, attachedBadges ? CORNERS[corner].attached : separated);
}

/**
 * Class of the image of a card with badges. Attached, the image ends 1px inside the card: the card is
 * scaled, the edges of image and badge are not rounded to the same pixel, and a line of the image
 * showed beyond the badge.
 */
export function useBadgedImageClass(hasBadge: boolean): string {
  const attached = useSettingsStore((state) => state.settings.attachedBadges);
  return attached && hasBadge ? '[clip-path:inset(1px)]' : '';
}
