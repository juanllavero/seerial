import { getCurrentFocusKey } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useEffectEvent } from 'react';
import { SEARCH_FOCUS_PREFIX, SEARCH_RESULT_FOCUS_PREFIX } from '../constants';

/** Printable characters accepted from a physical keyboard. */
const TYPABLE_CHARACTER = /^[\p{L}\p{N} '&:.,!?¿¡-]$/u;

function isTypingElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
}

interface SearchTypingOptions {
  hasQuery: boolean;
  onType: (text: string) => void;
  onDelete: () => void;
  /** Enter pressed right after typing on a physical keyboard. */
  onSubmit: () => void;
}

/**
 * Lets a physical keyboard type into the search while the focus is anywhere on the search page,
 * without breaking remote / arrow navigation:
 * - printable characters are appended to the query,
 * - Backspace deletes a character (and only acts as "back" when the query is empty or the focus
 *   is on a result),
 * - Enter right after typing jumps to the results instead of pressing the focused on-screen key.
 *
 * Runs in the capture phase so the spatial navigation and the global back handler never see the
 * keys it consumes.
 */
type TypingIntent = 'type' | 'delete' | 'submit' | 'navigate' | 'ignore';

/** Decides what a key press means for the search, without side effects. */
function getTypingIntent(
  event: KeyboardEvent,
  hasQuery: boolean,
  typedLast: boolean,
): TypingIntent {
  if (event.ctrlKey || event.metaKey || event.altKey || isTypingElement(event.target)) {
    return 'ignore';
  }

  const focusKey = getCurrentFocusKey() ?? '';
  if (!focusKey.startsWith(SEARCH_FOCUS_PREFIX)) return 'ignore';

  if (event.key === 'Backspace') {
    // On a result, or with nothing to delete, Backspace keeps acting as "back"
    return hasQuery && !focusKey.startsWith(SEARCH_RESULT_FOCUS_PREFIX) ? 'delete' : 'ignore';
  }

  if (event.key === 'Enter') return typedLast ? 'submit' : 'ignore';
  if (TYPABLE_CHARACTER.test(event.key)) return 'type';

  return 'navigate';
}

export function useSearchTyping({ hasQuery, onType, onDelete, onSubmit }: SearchTypingOptions) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent, typedState: { typed: boolean }) => {
    const intent = getTypingIntent(event, hasQuery, typedState.typed);

    if (intent === 'ignore') return;

    // Any other key (arrows, remote buttons) means the user is navigating again
    if (intent === 'navigate') {
      typedState.typed = false;
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    typedState.typed = intent !== 'submit';

    if (intent === 'type') onType(event.key);
    else if (intent === 'delete') onDelete();
    else onSubmit();
  });

  useEffect(() => {
    const typedState = { typed: false };
    const listener = (event: KeyboardEvent) => handleKeyDown(event, typedState);

    window.addEventListener('keydown', listener, true);
    return () => window.removeEventListener('keydown', listener, true);
  }, []);
}
