import ISO6391 from 'iso-639-1';
import i18n from 'i18next';

/**
 * Name of a language for a selector: in the language itself, so whoever speaks it finds it, and
 * between brackets in the language of the app, so anyone can tell 日本語 from 中文 ("日本語
 * (Japanese)"). Without brackets when both are the same.
 */
export function languageLabel(code: string): string {
  const native = ISO6391.getNativeName(code);
  if (!native) return code;

  let local = '';
  try {
    local = new Intl.DisplayNames([i18n.language || 'en'], { type: 'language' }).of(code) ?? '';
  } catch {
    // Without translation of its names the native one is enough
  }

  const same = !local || local === code || local.toLowerCase() === native.toLowerCase();
  return same ? native : `${native} (${local})`;
}

/** Options of a selector with every language of ISO 639-1 */
export const languageOptions = () =>
  ISO6391.getAllCodes().map((code) => ({ key: code, value: languageLabel(code) }));
