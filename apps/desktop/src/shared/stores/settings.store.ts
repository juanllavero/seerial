import { resolveAppLanguage } from '@seerial/domain';
import { createWithEqualityFn } from 'zustand/traditional';
import langs from '@/shared/localization/langs';
import { RECEIVER_FORMATS, type ReceiverFormat } from '@/shared/utils/receiver-formats';

export type ThemeMusicVolume = 'off' | 'low' | 'medium' | 'high' | 'veryHigh';
export type ScreensaverTimeout = 'off' | '1m' | '5m' | '10m' | '30m' | '1h';
export type VideoQuality = 'low' | 'normal' | 'high' | 'ultra' | 'maximum';
export type CardRoundness =
  | 'rounded-none'
  | 'rounded-sm'
  | 'rounded-md'
  | 'rounded-lg'
  | 'rounded-xl'
  | 'rounded-2xl'
  | 'rounded-3xl';

export interface AppSettings {
  // General
  language: string;
  /** Without a choice of the user, the language is the one of the system */
  languageChosen: boolean;
  watchedIndicator: boolean;
  /** 1 is the volume of the sound files, 0 turns the sounds off */
  feedbackSoundVolume: number;
  themeMusicVolume: ThemeMusicVolume;
  screensaver: ScreensaverTimeout;
  reduceAnimations: boolean;
  showEndTime: boolean;
  autoplayNext: boolean;
  /** Titles in kanji, hiragana or katakana are shown in romaji */
  romanizeJapanese: boolean;
  autoplayCountdown: number;
  /** Skip buttons for the intro, recap and credits, from TheIntroDB */
  skipSegments: boolean;

  // Appearance (with `watchedIndicator`)
  cardsPerRow: number;
  /** Space between content cards, in rem */
  cardSpacing: number;
  cardRoundness: CardRoundness;
  /** White outline around the focused card */
  cardOutline: boolean;
  /** Badges of the cards against their edge, instead of separated from it */
  attachedBadges: boolean;

  // Audio
  normalizeMultichannel: boolean;
  exclusiveAudio: boolean;
  /** What the receiver decodes. Only applies with exclusive audio */
  receiverFormats: ReceiverFormat[];
  /** Only applies with exclusive audio */
  audioStartDelayEnabled: boolean;
  /** Seconds */
  audioStartDelay: number;
  /** Seconds, for music */
  musicStartDelay: number;
  /** Music in PCM waits paused (the device keeps a signal) instead of playing and going back */
  musicWaitPaused: boolean;
  /** Seconds that music in PCM waits paused */
  musicPcmStartDelay: number;
  /** Hz, 0 keeps each song's own. Only applies with exclusive audio */
  musicSampleRate: number;

  // Video
  /** Only the original file: without it, the server converts what cannot be played as it is */
  directPlay: boolean;
  hardwareDecoding: boolean;
  videoQuality: VideoQuality;
}

/** Space between cards, in rem, that counts as 100 % (the lists were designed with it). */
export const CARD_SPACING_BASE = 1.25;

export const DEFAULT_SETTINGS: AppSettings = {
  language: resolveAppLanguage(
    navigator.languages,
    langs.map((lang) => lang.key),
  ),
  languageChosen: false,
  watchedIndicator: true,
  feedbackSoundVolume: 1,
  themeMusicVolume: 'medium',
  screensaver: 'off',
  reduceAnimations: false,
  showEndTime: true,
  autoplayNext: true,
  romanizeJapanese: true,
  autoplayCountdown: 5,
  skipSegments: true,
  cardsPerRow: 8,
  cardSpacing: 0.25,
  cardRoundness: 'rounded-lg',
  cardOutline: true,
  attachedBadges: false,

  normalizeMultichannel: false,
  exclusiveAudio: false,
  receiverFormats: [...RECEIVER_FORMATS],
  audioStartDelayEnabled: false,
  audioStartDelay: 2,
  musicStartDelay: 2,
  musicWaitPaused: false,
  musicPcmStartDelay: 2.5,
  musicSampleRate: 0,

  directPlay: true,
  hardwareDecoding: false,
  videoQuality: 'normal',
};

const STORAGE_KEY = 'app-settings';

function loadFromStorage(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const stored: Partial<AppSettings> & { feedbackSounds?: boolean } = JSON.parse(raw);
      // The sounds were only on or off
      if (stored.feedbackSounds === false) stored.feedbackSoundVolume ??= 0;
      delete stored.feedbackSounds;
      // Every setting is saved together: before `languageChosen`, "en" was just the old default
      if (!stored.languageChosen && stored.language === 'en') {
        stored.language = DEFAULT_SETTINGS.language;
      }
      return { ...DEFAULT_SETTINGS, ...stored };
    }
  } catch {
    // Corrupted data — fall back to defaults
  }
  return DEFAULT_SETTINGS;
}

function persistToStorage(settings: AppSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

/**
 * The lists of cards read the space between them from CSS (`--card-gap`, or `--card-gap-scale` for
 * those with a space of their own): changing it does not render them again.
 */
function applyCardSpacing({ cardSpacing }: AppSettings) {
  const { style } = document.documentElement;
  style.setProperty('--card-gap', `${cardSpacing}rem`);
  style.setProperty('--card-gap-scale', `${cardSpacing / CARD_SPACING_BASE}`);
}

interface SettingsState {
  settings: AppSettings;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

export const useSettingsStore = createWithEqualityFn<SettingsState>((set) => ({
  settings: loadFromStorage(),

  updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    set((state) => {
      const next = { ...state.settings, [key]: value };
      if (key === 'language') next.languageChosen = true;
      persistToStorage(next);
      if (key === 'cardSpacing') applyCardSpacing(next);
      return { settings: next };
    });
  },
}));

applyCardSpacing(useSettingsStore.getState().settings);
