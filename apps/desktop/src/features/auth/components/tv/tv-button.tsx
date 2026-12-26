import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo } from 'react';
import Spinner from './spinner';

interface TvButtonProps {
  focusKey: string;
  label: string;
  icon?: React.ReactNode;
  /** `primary`: the main action of the screen. `secondary`: translucent. `ghost`: only text. */
  variant?: 'primary' | 'secondary' | 'ghost';
  /** A choice among several (e.g. the type of user): marked while not focused. */
  selected?: boolean;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  onPress: () => void;
  onArrowPress?: (direction: string) => boolean;
}

const VARIANTS = {
  primary: 'bg-app-color text-black',
  secondary: 'bg-white/10 text-white',
  ghost: 'bg-transparent text-white/70',
};

/**
 * Pill button for the remote / gamepad: white when focused, like the rest of the app. The mouse
 * moves the focus to it, so there is a single highlighted element whatever is used.
 */
function TvButton({
  focusKey,
  label,
  icon,
  variant = 'secondary',
  selected = false,
  disabled = false,
  loading = false,
  className = '',
  onPress,
  onArrowPress,
}: TvButtonProps) {
  const inactive = disabled || loading;
  const { ref, focused, focusSelf } = useFocusable<object, HTMLButtonElement>({
    focusKey,
    onEnterPress: () => {
      if (!inactive) onPress();
    },
    onArrowPress: onArrowPress ? (direction) => onArrowPress(direction) : undefined,
  });

  let colors = VARIANTS[variant];
  if (focused) colors = 'bg-white text-black';
  else if (selected) colors = 'bg-app-color/20 text-app-color ring-[0.25dvh] ring-app-color/70';

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      aria-disabled={inactive || undefined}
      onMouseEnter={() => focusSelf()}
      onClick={() => {
        if (!inactive) onPress();
      }}
      className={`flex h-[6.2dvh] min-w-0 shrink-0 items-center justify-center gap-[1.2dvh] rounded-full px-[3.4dvh] transition-[transform,background-color,color,box-shadow,opacity] duration-150 ease-out ${colors} ${
        focused ? 'scale-[1.04] shadow-[0_1.2dvh_3.5dvh_rgba(0,0,0,0.45)]' : ''
      } ${disabled ? 'opacity-40' : ''} ${className}`}
    >
      {loading ? (
        <Spinner dark={focused || variant === 'primary'} />
      ) : (
        <>
          {icon}
          <div className="truncate text-[2.2dvh] font-semibold">{label}</div>
        </>
      )}
    </button>
  );
}

export default memo(TvButton);
