import { create } from 'zustand';
import { kv } from '@/shared/storage/kv';

const SETTINGS_KEY = 'seerial.settings';

/** Same choices as Apple Music: Automatic / Always / Off */
export type AtmosMode = 'automatic' | 'always' | 'off';

interface Settings {
  atmosMode: AtmosMode;
  showLyricsTranslation: boolean;
  showLyricsPronunciation: boolean;
  /** Keep playing similar songs from the catalog when the queue ends */
  autoplay: boolean;
  /** Download songs only on Wi-Fi */
  downloadOnWifiOnly: boolean;
}

interface SettingsState extends Settings {
  update: (patch: Partial<Settings>) => void;
}

const DEFAULTS: Settings = {
  atmosMode: 'automatic',
  showLyricsTranslation: true,
  showLyricsPronunciation: false,
  autoplay: true,
  downloadOnWifiOnly: false,
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULTS,
  ...kv.getJson<Partial<Settings>>(SETTINGS_KEY, {}),

  update: (patch) => {
    set(patch);
    const { update: _update, ...settings } = get();
    kv.setJson(SETTINGS_KEY, settings);
  },
}));

/**
 * Whether to ask the server for the Dolby Atmos version of songs.
 * In automatic mode iOS decides how to render it: spatial audio with head tracking on
 * compatible AirPods, Atmos on the iPhone speakers, and a stereo downmix elsewhere.
 */
export function prefersAtmos(mode: AtmosMode): boolean {
  return mode !== 'off';
}
