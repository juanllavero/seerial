import { ROOT_FOCUS_KEY, SpatialNavigation } from '@noriginmedia/norigin-spatial-navigation';
import { invoke } from '@tauri-apps/api/core';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useSettingsStore } from '../stores/settings.store';
import { amplifyWav } from '../utils/amplify-wav';
import { invalidatePreparedFormat } from '../utils/playback-delay';
import { useKeyboardShortcut } from './use-keyboard-shortcut';

const isWindows = /Windows/i.test(navigator.userAgent);

type SoundName = 'movement' | 'interaction';

/**
 * On Windows with exclusive audio mpv holds the device and the webview cannot be heard: the sound
 * goes through mpv, which mixes it into what it is playing. Unless it does not hold the device yet.
 */
function playSound(name: SoundName, audio: HTMLAudioElement | null) {
  const { exclusiveAudio, feedbackSoundVolume } = useSettingsStore.getState().settings;
  if (!isWindows || !exclusiveAudio) {
    playAudio(audio);
    return;
  }

  invoke<{ played: boolean; changedFormat: boolean }>('play_ui_sound', {
    sound: name,
    volume: feedbackSoundVolume,
  })
    .then(({ played, changedFormat }) => {
      if (changedFormat) invalidatePreparedFormat();
      if (!played) playAudio(audio);
    })
    .catch(console.error);
}

function playAudio(audio: HTMLAudioElement | null) {
  if (!audio?.src) {
    return;
  }

  audio.currentTime = 0;
  audio.play().catch(() => {
    // Ignore playback rejections caused by the WebView media policy.
  });
}

/** A sound of the app at a volume, where 1 is that of its file and it can go above it. */
function useSound(file: string, volume: number) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [wav, setWav] = useState<ArrayBuffer>();

  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}audio/${file}`)
      .then((response) => response.arrayBuffer())
      .then((buffer) => {
        if (!cancelled) setWav(buffer);
      })
      .catch((error) => console.error('Error loading a feedback sound:', error));
    return () => {
      cancelled = true;
    };
  }, [file]);

  useEffect(() => {
    if (!wav) return;

    const url = URL.createObjectURL(amplifyWav(wav, Math.max(volume, 1)));
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.volume = Math.min(volume, 1);
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
      audioRef.current = null;
      URL.revokeObjectURL(url);
    };
  }, [wav, volume]);

  return audioRef;
}

export function useFeedbackSounds() {
  const volume = useSettingsStore((state) => state.settings.feedbackSoundVolume);
  const movementAudioRef = useSound('movement.wav', volume);
  const interactionAudioRef = useSound('interaction.wav', volume);
  const playMovementSound = useEffectEvent(() => {
    if (volume === 0 || focusMutedRef.current) {
      return;
    }

    playSound('movement', movementAudioRef.current);
  });

  const playInteractionSound = useEffectEvent(() => {
    if (volume === 0) {
      return;
    }

    playSound('interaction', interactionAudioRef.current);
  });

  // After Enter or going back, and until another key or a click, the focus is moved by the app and
  // not by the user (that of the page that was just shown): its sound would follow the other one
  const focusMutedRef = useRef(false);

  const handleAnyKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    // The same keys as `useKeyboardBack`, which also leaves the typing to its field
    const isBack =
      (event.key === 'Escape' || event.key === 'Backspace') &&
      !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) &&
      !(target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable);

    focusMutedRef.current = event.key === 'Enter' || isBack;
    if (isBack && !event.repeat) playInteractionSound();
  });

  useEffect(() => {
    const handlePointerDown = () => {
      focusMutedRef.current = false;
    };

    // Capture: before the navigation moves the focus because of this key
    window.addEventListener('keydown', handleAnyKeyDown, true);
    window.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      window.removeEventListener('keydown', handleAnyKeyDown, true);
      window.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, []);

  // The new volume is heard while it is being chosen. Declared after the sounds, so the one with
  // that volume has already been created
  const previousVolumeRef = useRef(volume);
  useEffect(() => {
    if (previousVolumeRef.current === volume) return;
    previousVolumeRef.current = volume;
    if (volume > 0) playSound('movement', movementAudioRef.current);
  }, [volume, movementAudioRef]);

  useEffect(() => {
    const originalSetCurrentFocusedKey =
      SpatialNavigation.setCurrentFocusedKey.bind(SpatialNavigation);

    SpatialNavigation.setCurrentFocusedKey = ((newFocusKey, focusDetails) => {
      const previousFocusKey = SpatialNavigation.getCurrentFocusKey();

      originalSetCurrentFocusedKey(newFocusKey, focusDetails);

      if (
        previousFocusKey &&
        previousFocusKey !== ROOT_FOCUS_KEY &&
        previousFocusKey !== newFocusKey
      ) {
        playMovementSound();
      }
    }) as typeof SpatialNavigation.setCurrentFocusedKey;

    return () => {
      SpatialNavigation.setCurrentFocusedKey = originalSetCurrentFocusedKey;
    };
  }, []);

  useKeyboardShortcut({
    key: 'Enter',
    enabled: volume > 0,
    onKeyDown: useEffectEvent((event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }

      playInteractionSound();
    }),
  });
}
