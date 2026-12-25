import { pause, resume } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useRef } from 'react';

export type EditorKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'enter'
  | 'back'
  | 'plus'
  | 'minus'
  | 'space'
  | 'delete'
  | 'tab'
  | 'pageup'
  | 'pagedown'
  | 'home'
  | 'end'
  | 'comma'
  | 'period'
  /** A letter: `letterOf(event)` says which one */
  | 'letter'
  /** A digit: `digitOf(event)` says which one */
  | 'digit';

/** The letter of a `letter` key, lowercase */
export const letterOf = (event: KeyboardEvent): string => event.key.toLowerCase();

/** The digit of a `digit` key */
export const digitOf = (event: KeyboardEvent): number => Number(event.key);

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
    case 'Escape':
    case 'GoBack':
    case 'BrowserBack':
      return 'back';
    case 'Backspace':
    case 'Delete':
      return 'delete';
    case ' ':
      return 'space';
    case 'Tab':
      return 'tab';
    case 'PageUp':
      return 'pageup';
    case 'PageDown':
      return 'pagedown';
    case 'Home':
      return 'home';
    case 'End':
      return 'end';
    case ',':
      return 'comma';
    case '.':
      return 'period';
    case '+':
    case '=':
      return 'plus';
    case '-':
    case '_':
      return 'minus';
    default:
      if (/^[a-zA-Z]$/.test(event.key)) return 'letter';
      if (/^[0-9]$/.test(event.key)) return 'digit';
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

type KeyHandler = (key: EditorKey, event: KeyboardEvent) => boolean | undefined;

/** Looks at every key before the screen does (the steps bar, a question that waits for an answer) */
let globalHandler: KeyHandler | null = null;

export function useEditorGlobalKeys(handler: KeyHandler): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const own: KeyHandler = (key, event) => handlerRef.current(key, event);
    globalHandler = own;
    return () => {
      if (globalHandler === own) globalHandler = null;
    };
  }, []);
}

/**
 * Keys of the editor (arrows, Enter, Esc, Space, Del, Tab, letters, digits and +/-). The handler returns `true` when it used the
 * key. While typing in a field the handler is not asked: the field deals with its own keys.
 * `repeat` is true for a key that is being held.
 */
export function useEditorKeys(handler: KeyHandler, enabled = true): void {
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
      if (globalHandler?.(key, event)) return;
      handlerRef.current(key, event);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enabled]);
}

export type EditorShortcut = 'save' | 'undo' | 'redo';

/**
 * Ctrl (or Cmd) + S, Z and Y. Saving works while typing in a field too; undo and redo are left to
 * the field then, which has its own.
 */
export function useEditorShortcuts(
  handler: (shortcut: EditorShortcut) => void,
  enabled = true,
): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const letter = event.key.toLowerCase();
      let shortcut: EditorShortcut | null = null;
      if (letter === 's') shortcut = 'save';
      else if (letter === 'z') shortcut = event.shiftKey ? 'redo' : 'undo';
      else if (letter === 'y') shortcut = 'redo';
      if (!shortcut) return;
      if (shortcut !== 'save' && isTypingTarget(event.target)) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) handlerRef.current(shortcut);
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enabled]);
}

/**
 * Cursor over a menu: past one end it goes to the other. A key that is being held stops at the end,
 * as in the menus of the rest of the app.
 */
export function stepMenuIndex(
  index: number,
  key: 'up' | 'down',
  length: number,
  isHeld: boolean,
): number {
  const next = index + (key === 'down' ? 1 : -1);
  if (isHeld || length === 0) return clampIndex(next, length);
  return (next + length) % length;
}

/** Cursor over a list: up and down move it, clamped to the ends. */
export function clampIndex(index: number, length: number): number {
  return Math.max(0, Math.min(length - 1, index));
}
