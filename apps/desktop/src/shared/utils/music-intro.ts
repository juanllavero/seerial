import { useMusicStore } from '@seerial/stores';
import { useSyncExternalStore } from 'react';
import { useSettingsStore } from '@/shared/stores/settings.store';

/** How long the animation that hides the receiver warm-up lasts. */
export const MUSIC_INTRO_MS = 2500;

let isActive = false;
let endTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function setActive(value: boolean): void {
  isActive = value;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The user asked for less motion: in the app, or in the system. */
export function shouldReduceMotion(): boolean {
  if (useSettingsStore.getState().settings.reduceAnimations) return true;
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** How long the animation that closes the music player lasts. */
export const MUSIC_OUTRO_MS = 300;

/** Only when the warm-up is on, and for users that did not ask for less motion. */
function shouldPlayIntro(): boolean {
  const { exclusiveAudio, audioStartDelayEnabled } = useSettingsStore.getState().settings;
  return exclusiveAudio && audioStartDelayEnabled && !shouldReduceMotion();
}

function startIntro(): void {
  clearTimeout(endTimer);
  setActive(true);
  endTimer = setTimeout(() => setActive(false), MUSIC_INTRO_MS + 100);
}

// The player opens when it is shown and expanded at once, with nothing playing yet. Listening to
// the store (not to the component) makes the start of the animation the very moment it opens.
useMusicStore.subscribe((state, previous) => {
  const isOpen = state.isShown && state.isExpanded;
  const wasOpen = previous.isShown && previous.isExpanded;
  if (isOpen && !wasOpen && !state.isPlaying && shouldPlayIntro()) startIntro();
  if (!isOpen && wasOpen) {
    clearTimeout(endTimer);
    setActive(false);
  }
});

/** True while the opening animation of the music player runs. */
export const useMusicIntroActive = (): boolean => useSyncExternalStore(subscribe, () => isActive);
