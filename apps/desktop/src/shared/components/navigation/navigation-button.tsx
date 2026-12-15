import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { CSSProperties } from 'react';
import { memo, useEffect } from 'react';
import { useLongPressEnter } from '@/shared/hooks/use-long-press-enter';
import Tertiary from '../text/tertiary';
import { Button } from '../ui/button';

interface FocusableButtonProps {
  text?: string;
  title?: string;
  className?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  disabled?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  /** Holding Enter on the focused button: a tap of Enter then runs `onClick` on release. */
  onLongPress?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  /** For content that changes while the button is focused. */
  onFocusChange?: (focused: boolean) => void;
  onArrowPress?: (direction: string) => boolean | undefined;
  customKey?: string;
  selected?: boolean;
  /** Background of the selected button while it is not focused. None by default. */
  selectedBackgroundColor?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  hideText?: boolean;
  animateText?: boolean;
  /** Second line under `text`. With it (or `trailing`) the button is a wide two-line row. */
  detail?: string;
  /** Content at the right end of a two-line row */
  trailing?: React.ReactNode | ((focused: boolean) => React.ReactNode);
}

function getTextColor(focused: boolean, selected: boolean): string {
  if (focused) return 'black';
  if (selected) return 'var(--app-color)';
  return 'white';
}

function getBackgroundColor(focused: boolean, selected: boolean, variant: string): string {
  if (focused) return 'white';
  if (variant === 'ghost' || selected) return 'transparent';
  return 'var(--muted)';
}

function AnimatedText({
  visible,
  textColor,
  hasIcon,
  text,
}: {
  visible: boolean;
  textColor: string;
  hasIcon: boolean;
  text: string;
}) {
  const style: CSSProperties = {
    display: 'inline-block',
    maxWidth: visible ? '500px' : '0px',
    opacity: visible ? 1 : 0,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
    transition: 'max-width 300ms ease, opacity 150ms ease',
  };

  return (
    <span style={style}>
      <Tertiary style={{ color: textColor }} className={hasIcon ? 'ml-4' : ''}>
        {text}
      </Tertiary>
    </span>
  );
}

function FocusableButton({
  text,
  title,
  icon,
  className,
  children,
  disabled,
  onClick,
  onLongPress,
  onFocus,
  onBlur,
  onFocusChange,
  onArrowPress,
  customKey,
  selected = false,
  selectedBackgroundColor,
  variant = 'primary',
  hideText = false,
  animateText = false,
  detail,
  trailing,
}: FocusableButtonProps) {
  const { ref, focused } = useFocusable({
    // With a long press, Enter is handled on release (see useLongPressEnter)
    onEnterPress: onLongPress ? undefined : onClick,
    onFocus,
    onBlur,
    onArrowPress: onArrowPress
      ? (direction) => {
          const shouldContinueNavigation = onArrowPress(direction);

          return shouldContinueNavigation ?? true;
        }
      : undefined,
    focusKey: customKey,
  });

  useEffect(() => {
    onFocusChange?.(focused);
  }, [focused, onFocusChange]);

  useLongPressEnter(
    focused,
    onLongPress,
    onClick ? () => onClick({} as React.MouseEvent) : undefined,
  );

  const textColor = getTextColor(focused, selected);
  const backgroundColor =
    selected && !focused && selectedBackgroundColor
      ? selectedBackgroundColor
      : getBackgroundColor(focused, selected, variant);
  const rounded = (icon && hideText && !focused) || (!icon && !text);
  const shouldAnimate = animateText && hideText;
  const showText = !hideText || focused;

  if (detail || trailing) {
    return (
      <Button
        ref={ref}
        size={null}
        title={title}
        data-focus-key={customKey}
        className={`${className ?? ''} w-full justify-between gap-6 rounded-2xl px-6 py-3 text-left hover:text-black`}
        style={{ color: textColor, backgroundColor }}
        disabled={disabled}
        onClick={onClick}
      >
        <span className="flex min-w-0 flex-col items-start gap-1">
          <Tertiary style={{ color: textColor }} className="max-w-full truncate">
            {text}
          </Tertiary>
          {detail && (
            <span
              className="max-w-full truncate text-[1.8vh]"
              style={{ color: textColor, opacity: 0.65 }}
            >
              {detail}
            </span>
          )}
        </span>
        {trailing && (
          <span className="flex shrink-0 items-center" style={{ color: textColor }}>
            {typeof trailing === 'function' ? trailing(focused) : trailing}
          </span>
        )}
      </Button>
    );
  }

  return (
    <Button
      ref={ref}
      size={null}
      title={title}
      data-focus-key={customKey}
      className={`${className} max-h-[5vh] ${rounded ? 'p-4' : 'px-8 py-4'}
      rounded-full text-black hover:text-black `}
      style={{
        color: textColor,
        backgroundColor,
        transition: shouldAnimate ? 'padding 200ms ease' : undefined,
      }}
      disabled={disabled}
      onClick={onClick}
    >
      {icon}
      {shouldAnimate && text ? (
        <AnimatedText visible={showText} textColor={textColor} hasIcon={!!icon} text={text} />
      ) : (
        showText &&
        text && (
          <Tertiary style={{ color: textColor }} className={icon ? 'ml-4' : ''}>
            {text}
          </Tertiary>
        )
      )}
      {children}
    </Button>
  );
}

export default memo(FocusableButton);
