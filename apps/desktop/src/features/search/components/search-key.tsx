import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo } from 'react';

interface SearchKeyProps {
  focusKey: string;
  label: React.ReactNode;
  className?: string;
  /** Left aligned text, for list items instead of keyboard keys. */
  alignStart?: boolean;
  onPress: () => void;
  onFocus?: (focusKey: string) => void;
  onArrowPress?: (direction: string) => boolean;
}

/** Focusable key of the on-screen keyboard (also used for the suggestion / recent lists). */
function SearchKey({
  focusKey,
  label,
  className = '',
  alignStart = false,
  onPress,
  onFocus,
  onArrowPress,
}: SearchKeyProps) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: onPress,
    onFocus: () => onFocus?.(focusKey),
    onArrowPress: onArrowPress ? (direction) => onArrowPress(direction) : undefined,
  });

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      onClick={onPress}
      className={`flex h-[5.4dvh] min-w-0 cursor-pointer items-center gap-[1dvh] overflow-hidden rounded-xl px-[1.4dvh] text-[2.3dvh] transition-[background-color,color,transform] duration-100 ${
        alignStart ? 'justify-start' : 'justify-center'
      } ${focused ? 'scale-105 bg-white font-semibold text-black' : 'bg-white/10 text-white hover:bg-white/20'} ${className}`}
    >
      {label}
    </button>
  );
}

export default memo(SearchKey);
