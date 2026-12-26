import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo, useEffect, useRef } from 'react';

interface TvTextFieldProps {
  focusKey: string;
  label: string;
  value: string;
  placeholder?: string;
  type?: 'text' | 'password';
  /** Numbers only (the port): the physical keyboard of a TV remote shows its digits. */
  inputMode?: 'text' | 'numeric' | 'decimal';
  icon?: React.ReactNode;
  /** The field the on-screen keyboard writes into, also while the focus is on the keyboard. */
  active: boolean;
  invalid?: boolean;
  disabled?: boolean;
  onActivate: () => void;
  onChange: (value: string) => void;
  /** Enter on the field: the next field, or the action of the form on the last one. */
  onEnter: () => void;
}

/**
 * A field that is reached with the arrows like any other element. While it has the focus, its
 * input has it too, so a physical keyboard types into it; with a gamepad the on-screen keyboard
 * writes into the active field.
 */
function TvTextField({
  focusKey,
  label,
  value,
  placeholder,
  type = 'text',
  inputMode = 'text',
  icon,
  active,
  invalid = false,
  disabled = false,
  onActivate,
  onChange,
  onEnter,
}: TvTextFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { ref, focused, focusSelf } = useFocusable<object, HTMLDivElement>({
    focusKey,
    onEnterPress: onEnter,
    onFocus: onActivate,
  });

  // The input follows the focus of the navigation, so the physical keyboard types where it is
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    if (focused) {
      input.focus({ preventScroll: true });
      const end = input.value.length;
      // Password inputs do not allow setting the selection in every webview
      try {
        input.setSelectionRange(end, end);
      } catch {
        /* ignore */
      }
    } else if (document.activeElement === input) {
      input.blur();
    }
  }, [focused]);

  let frame = 'bg-white/[0.06] ring-white/10';
  if (focused) frame = 'bg-white/[0.14] ring-white shadow-[0_1dvh_3dvh_rgba(0,0,0,0.35)]';
  else if (active) frame = 'bg-white/[0.08] ring-app-color/70';
  if (invalid && !focused) frame = 'bg-red-500/10 ring-red-400/70';

  return (
    <div className="flex flex-col gap-[0.9dvh]">
      <div
        className={`pl-[0.4dvh] text-[1.7dvh] font-medium tracking-wide uppercase transition-colors ${
          focused || active ? 'text-white/85' : 'text-white/45'
        }`}
      >
        {label}
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the input inside is the control */}
      <div
        ref={ref}
        data-focus-key={focusKey}
        onMouseDown={() => focusSelf()}
        className={`flex h-[7.4dvh] items-center gap-[1.6dvh] rounded-2xl px-[2.2dvh] ring-[0.3dvh] transition-[background-color,box-shadow] duration-150 ${frame} ${
          disabled ? 'opacity-50' : ''
        }`}
      >
        {icon && (
          <div className={`shrink-0 ${focused ? 'text-white' : 'text-white/45'}`}>{icon}</div>
        )}
        <input
          ref={inputRef}
          type={type}
          inputMode={inputMode}
          value={value}
          disabled={disabled}
          tabIndex={-1}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={placeholder}
          aria-label={label}
          onChange={(event) => onChange(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-[2.6dvh] text-white caret-app-color outline-none placeholder:text-white/30"
        />
      </div>
    </div>
  );
}

export default memo(TvTextField);
