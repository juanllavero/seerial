import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { CSSProperties } from 'react';
import { memo, useEffect } from 'react';
import { useLongPressEnter } from '@/shared/hooks/use-long-press-enter';
import { MENU_ROW_ATTRIBUTE, wrapMenuFocus } from '../menus/wrap-menu-focus';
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
  /**
   * A row of a menu: translucent focus with a white outline instead of the white pill, and the content
   * (`children`) lays itself out. The size and shape come from `className`. Up on the first row
   * goes to the last one, and down on the last one to the first.
   */
  menu?: boolean;
  /** The look of a row of a menu, for a button that is in a menu but is not one of its rows. */
  menuLook?: boolean;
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
  menu = false,
  menuLook = false,
}: FocusableButtonProps) {
  const { ref, focused } = useFocusable({
    // With a long press, Enter is handled on release (see useLongPressEnter)
    onEnterPress: onLongPress ? undefined : onClick,
    onFocus,
    onBlur,
    onArrowPress:
      onArrowPress || menu
        ? (direction, _props, details): boolean => {
            if (onArrowPress?.(direction) === false) return false;
            const isHeld = (details.pressedKeys[direction] ?? 0) > 1;
            return !(menu && wrapMenuFocus(ref.current, direction, isHeld));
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

  if (menu || menuLook) {
    return (
      <Button
        ref={ref}
        size={null}
        variant={null}
        title={title}
        {...(menu ? MENU_ROW_ATTRIBUTE : {})}
        data-focus-key={customKey}
        data-focused={focused || undefined}
        className={`group ${className ?? ''} hover:bg-white/8`}
        style={{
          color: menuLook && selected && !selectedBackgroundColor ? 'var(--app-color)' : 'white',
          backgroundColor: focused
            ? 'rgba(255, 255, 255, 0.13)'
            : selected
              ? selectedBackgroundColor
              : undefined,
          boxShadow: focused ? 'inset 0 0 0 0.22dvh white' : undefined,
          transition: 'background-color 150ms ease, box-shadow 150ms ease',
        }}
        disabled={disabled}
        onClick={onClick}
      >
        {children}
      </Button>
    );
  }

  return (
    <Button
      ref={ref}
      size={null}
      title={title}
      data-focus-key={customKey}
      data-focused={focused || undefined}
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
