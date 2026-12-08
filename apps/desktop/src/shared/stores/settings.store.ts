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
  feedbackSounds: boolean;
  themeMusicVolume: ThemeMusicVolume;
  screensaver: ScreensaverTimeout;
  reduceAnimations: boolean;
  showEndTime: boolean;
  autoplayNext: boolean;
  autoplayCountdown: number;
  /** Skip buttons for the intro, recap and credits, from TheIntroDB */
  skipSegments: boolean;
  cardsPerRow: number;
  cardRoundness: CardRoundness;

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

export const DEFAULT_SETTINGS: AppSettings = {
  language: resolveAppLanguage(
    navigator.languages,
    langs.map((lang) => lang.key),
  ),
  languageChosen: false,
  watchedIndicator: true,
  feedbackSounds: true,
  themeMusicVolume: 'medium',
  screensaver: 'off',
  reduceAnimations: false,
  showEndTime: true,
  autoplayNext: true,
  autoplayCountdown: 5,
  skipSegments: true,
  cardsPerRow: 8,
  cardRoundness: 'rounded-lg',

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
      const stored: Partial<AppSettings> = JSON.parse(raw);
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
      return { settings: next };
    });
  },
}));
