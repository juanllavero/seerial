import { pause, resume } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useRef } from 'react';

export type EditorKey = 'up' | 'down' | 'left' | 'right' | 'enter' | 'back' | 'plus' | 'minus';

function toEditorKey(event: KeyboardEvent): EditorKey | null {
  switch (event.key) {
    case 'ArrowUp':
      return 'up';
    case 'ArrowDown':
      return 'down';
    case 'ArrowLeft':
      return 'left';
    case 'ArrowRight':
      return 'right';
    case 'Enter':
      return 'enter';
    // A TV remote has a single "back" button: Esc, Backspace and Del are the same key here
    case 'Escape':
    case 'Backspace':
    case 'Delete':
    case 'GoBack':
    case 'BrowserBack':
      return 'back';
    case '+':
    case '=':
      return 'plus';
    case '-':
    case '_':
      return 'minus';
    default:
      return null;
  }
}

/** The editor only uses these keys; the rest of the keyboard is for typing. */
export function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
  );
}

/** Spatial navigation and the other key handlers of the app step aside while the editor is open. */
export function useEditorKeyboardOwner(): void {
  useEffect(() => {
    pause();

    // Whatever the screen of the editor did not use must not reach the rest of the app: a "back"
    // that nobody here handles would close the player under the editor. (The screens handle the
    // keys earlier, in the capture phase; this only sees the leftovers.)
    const swallow = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (toEditorKey(event)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener('keydown', swallow);

    return () => {
      document.removeEventListener('keydown', swallow);
      resume();
    };
  }, []);
}

/**
 * Keys of the editor (arrows, Enter, Esc, Del and +/-). The handler returns `true` when it used the
 * key. While typing in a field the handler is not asked: the field deals with its own keys.
 * `repeat` is true for a key that is being held.
 */
export function useEditorKeys(
  handler: (key: EditorKey, event: KeyboardEvent) => boolean | undefined,
  enabled = true,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      const key = toEditorKey(event);
      if (!key) return;

      // Nothing else of the app sees these keys while the editor is open
      event.preventDefault();
      event.stopImmediatePropagation();
      handlerRef.current(key, event);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enabled]);
}

/** Cursor over a list: up and down move it, clamped to the ends. */
export function clampIndex(index: number, length: number): number {
  return Math.max(0, Math.min(length - 1, index));
}
