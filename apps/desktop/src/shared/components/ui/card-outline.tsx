import { useSettingsStore } from '@/shared/stores';

interface CardOutlineProps {
  focused: boolean;
  /** While a card is being moved its outline is always shown, also with the setting off. */
  reordering?: boolean;
}

/**
 * Outline of a focused card. It is drawn over the image with the radius of the card (the parent has
 * to be `relative` and rounded): as a border around the image, the background showed in the corners.
 * It fades with the card: only its opacity changes, which does not paint the card again.
 */
function CardOutline({ focused, reordering = false }: CardOutlineProps) {
  const enabled = useSettingsStore((state) => state.settings.cardOutline);
  const reduceAnimations = useSettingsStore((state) => state.settings.reduceAnimations);

  // With the setting on it is always there, to be able to fade out too
  if (!reordering && !enabled) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-10 rounded-[inherit] border-2 ${reordering ? 'border-yellow-400' : 'border-white'} ${reordering || focused ? 'opacity-100' : 'opacity-0'} ${reduceAnimations ? '' : 'transition-opacity duration-350 ease-out motion-reduce:transition-none'}`}
    />
  );
}

export default CardOutline;
