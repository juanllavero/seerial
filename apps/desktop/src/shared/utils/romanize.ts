import { useSyncExternalStore } from 'react';
import { useSettingsStore } from '@/shared/stores/settings.store';

// Kana, kanji and the symbols that come with them (long vowel mark, middle dot, ideographic marks)
const JAPANESE = /[぀-ヿ㐀-䶿一-鿿ｦ-ﾟ]/;
const JAPANESE_RUN = /[　-ヿ㐀-䶿一-鿿＀-￯]+/g;
const KANJI = /[㐀-䶿一-鿿]/;

type Converter = {
  convert: (text: string, options: Record<string, string>) => Promise<string>;
};

const cache = new Map<string, string>();
const pending = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let converter: Promise<Converter> | null = null;

export function hasJapanese(text: string | null | undefined): text is string {
  return !!text && JAPANESE.test(text);
}

/** The dictionary (some 17 MB) is only loaded the first time there is something to convert. */
function loadConverter(): Promise<Converter> {
  converter ??= (async () => {
    const [{ default: Kuroshiro }, { default: Analyzer }] = await Promise.all([
      import('kuroshiro'),
      import('kuroshiro-analyzer-kuromoji'),
    ]);
    const kuroshiro = new Kuroshiro();
    await kuroshiro.init(new Analyzer({ dictPath: `${window.location.origin}/dict/` }));
    return kuroshiro as Converter;
  })().catch((error) => {
    // Without the dictionary the texts stay as they are
    console.error('Romanization is not available:', error);
    converter = null;
    throw error;
  });
  return converter;
}

// Grammatical particles stay in lowercase, as in "Sen to Chihiro no Kamikakushi"
const PARTICLES = new Set(['to', 'no', 'wa', 'ga', 'wo', 'o', 'ni', 'de', 'e', 'mo', 'ya', 'ka']);

function capitalize(words: string) {
  return words
    .replace(/\s+([.,!?:;)\]])/g, '$1')
    .split(' ')
    .map((word, index) =>
      index > 0 && PARTICLES.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

async function convertRun(kuroshiro: Converter, run: string) {
  // Only kanji need the words to be told apart: kana alone is read as it is written
  const mode = KANJI.test(run) ? 'spaced' : 'normal';
  const romaji = await kuroshiro.convert(run, { to: 'romaji', mode, romajiSystem: 'hepburn' });
  return capitalize(romaji.replace(/\s+/g, ' ').trim());
}

async function convert(text: string) {
  const kuroshiro = await loadConverter();
  // Latin words, digits and punctuation around the Japanese stay untouched
  const parts = text.split(JAPANESE_RUN);
  const runs = text.match(JAPANESE_RUN) ?? [];
  let result = '';
  for (let index = 0; index < parts.length; index++) {
    result += parts[index];
    if (index < runs.length) {
      const converted = await convertRun(kuroshiro, runs[index]);
      const next = parts[index + 1] ?? '';
      result += converted + (converted && /^[\p{L}\p{N}]/u.test(next) ? ' ' : '');
    }
  }
  return result.replace(/ {2,}/g, ' ').trim();
}

function schedule(text: string) {
  if (pending.has(text)) return;
  pending.add(text);
  convert(text)
    .then((romanized) => cache.set(text, romanized))
    // Kept as it is, and not tried again
    .catch(() => cache.set(text, text))
    .finally(() => {
      pending.delete(text);
      version++;
      for (const listener of listeners) listener();
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getVersion = () => version;

/** The romaji of a text with Japanese; the text itself while it is converted or if it has none. */
export function useRomanized<T extends string | null | undefined>(text: T): T | string {
  const enabled = useSettingsStore((state) => state.settings.romanizeJapanese);
  useSyncExternalStore(subscribe, getVersion);

  if (!enabled || !hasJapanese(text)) return text;
  const cached = cache.get(text);
  if (cached !== undefined) return cached;
  schedule(text);
  return text;
}

/** Romaji of a lyric line, in lowercase and ready to be edited. Rejects if it cannot be converted. */
export async function romanizeLyricLine(text: string): Promise<string> {
  if (!hasJapanese(text)) return text;
  return (await convert(text)).toLowerCase();
}
