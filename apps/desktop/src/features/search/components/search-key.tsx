import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo } from 'react';

interface SearchKeyProps {
  focusKey: string;
  label: React.ReactNode;
  className?: string;
  /** `list`: left aligned, smaller row for the suggestion / recent lists. */
  variant?: 'key' | 'list';
  onPress: () => void;
  onFocus?: (focusKey: string) => void;
  onArrowPress?: (direction: string) => boolean;
}

// The global `button { font: inherit }` rule is unlayered, so the font size needs `!`
const VARIANT_CLASSES = {
  key: 'h-[5dvh] justify-center text-[2.3dvh]!',
  list: 'h-[4.6dvh] shrink-0 justify-start text-[2dvh]!',
};

/**
 * Focusable key of the on-screen keyboard (also used for the suggestion / recent lists).
 *
 * Labels must not use `<span>`: the global `span { color }` rule would keep them white on the
 * white focused background.
 */
function SearchKey({
  focusKey,
  label,
  className = '',
  variant = 'key',
  onPress,
  onFocus,
  onArrowPress,
}: SearchKeyProps) {
  const { ref, focused } = useFocusable<object, HTMLButtonElement>({
    focusKey,
    onEnterPress: onPress,
    onFocus: () => {
      // Lists can be taller than the panel: keep the focused row visible
      ref.current?.scrollIntoView({ block: 'nearest' });
      onFocus?.(focusKey);
    },
    onArrowPress: onArrowPress ? (direction) => onArrowPress(direction) : undefined,
  });

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      onClick={onPress}
      className={`flex min-w-0 cursor-pointer items-center gap-[1dvh] overflow-hidden rounded-xl px-[1.4dvh] transition-[background-color,color,transform] duration-100 ${VARIANT_CLASSES[variant]} ${
        focused
          ? 'scale-105 bg-white font-semibold text-black'
          : 'bg-white/10 text-white hover:bg-white/20'
      } ${className}`}
    >
      {label}
    </button>
  );
}

export default memo(SearchKey);
