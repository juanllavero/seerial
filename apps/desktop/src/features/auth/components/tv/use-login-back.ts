import { useEffect, useEffectEvent } from 'react';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

/**
 * The back button of the gamepad or remote (Escape or Backspace). Escape also leaves a field;
 * Backspace inside one deletes, as always. Without `onBack` nothing is done.
 */
export function useLoginBack(onBack: (() => void) | undefined) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!onBack || event.defaultPrevented || event.repeat) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const isBack = event.key === 'Escape' || (event.key === 'Backspace' && !isTyping(event.target));
    if (!isBack) return;
    event.preventDefault();
    onBack();
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}
