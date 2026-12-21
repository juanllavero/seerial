/**
 * Line-level transliteration ("kowaba ru kokoro") → one piece per synchronized original word.
 *
 * Some word-timed lyrics (`itunes:timing="Word"`) ship their transliteration as one plain text
 * per line instead of timed spans, so it cannot be placed under each original word. This aligns
 * the two: the cut points of the transliteration are chosen to fit the original words. Words
 * written in kana are converted to romaji and act as anchors; words with kanji have no known
 * reading, so they take the stretch between anchors, in proportion to their size.
 */

// ─── Kana → romaji ────────────────────────────────────────────────────────────

const KANA_ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'o', ん: 'n', ゔ: 'vu',
};

const SMALL_Y: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };
const SMALL_VOWEL: Record<string, string> = { ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };

/** Consonant part of a syllable ("shi" → "sh", "ka" → "k"). */
function consonantOf(syllable: string): string {
  if (syllable === 'n') return 'n';
  return syllable.slice(0, -1);
}

function toHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** Characters that carry no reading (punctuation, spaces). */
const SILENT = /[\s、。，．・！？!?「」『』（）()\[\]～〜…‥,.'"’”“‘-]/;

/** Particles whose reading changes: は → wa/ha, を → o/wo, へ → e/he. */
const PARTICLE_VARIANTS: Record<string, [string, string]> = {
  は: ['wa', 'ha'],
  を: ['o', 'wo'],
  へ: ['e', 'he'],
};

/**
 * Romaji of a text written only in kana, or null when it has anything else. Returns every
 * plausible reading (a particle can be read two ways).
 */
function kanaToRomaji(text: string): string[] | null {
  const chars = Array.from(toHiragana(text).replace(/ヴ/g, 'ゔ'));
  let variants: string[] = [''];
  let doubleNext = false;
  let previous = '';

  /** Adds a syllable (doubling its first consonant after a small っ). */
  const append = (piece: string) => {
    const doubled = doubleNext ? (piece.startsWith('ch') ? `t${piece}` : piece[0] + piece) : piece;
    doubleNext = false;
    previous = piece;
    variants = variants.map((variant) => variant + doubled);
  };

  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (SILENT.test(c)) continue;

    if (c === 'っ') {
      doubleNext = true;
      continue;
    }
    if (c === 'ー') {
      const vowel = previous.at(-1);
      if (!vowel) return null;
      append(vowel);
      continue;
    }

    const syllable = KANA_ROMAJI[c];
    if (!syllable) return null;

    const nextChar = chars[i + 1];
    if (nextChar && SMALL_Y[nextChar] && syllable.endsWith('i') && syllable.length > 1) {
      const consonant = consonantOf(syllable);
      const glide = consonant === 'sh' || consonant === 'ch' || consonant === 'j' ? '' : 'y';
      append(consonant + glide + SMALL_Y[nextChar]);
      i++;
      continue;
    }
    if (nextChar && SMALL_VOWEL[nextChar]) {
      const vowel = SMALL_VOWEL[nextChar];
      // せぇ, ねぇ, あぁ: the small vowel lengthens the syllable; ふぁ, てぃ, うぃ are foreign sounds.
      const sameVowel = syllable.endsWith(vowel);
      append(sameVowel ? syllable + vowel : (c === 'う' ? 'w' : consonantOf(syllable)) + vowel);
      i++;
      continue;
    }

    const particle = PARTICLE_VARIANTS[c];
    if (particle) {
      const base = doubleNext ? [particle[0], particle[1]].map((p) => p[0] + p) : particle;
      doubleNext = false;
      previous = particle[0];
      const next: string[] = [];
      for (const variant of variants.slice(0, 4)) for (const option of base) next.push(variant + option);
      variants = next;
      continue;
    }

    append(syllable);
  }

  return variants;
}

// ─── Expected reading of an original word ─────────────────────────────────────

interface WordExpectation {
  /** Known romaji readings (kana or Latin words); empty when the reading is unknown. */
  readings: string[];
  /** Expected length of the transliteration, in characters. */
  estimate: number;
  /** Readings of the kana a word with kanji starts / ends with ("愚かさ" ends in "kasa"). */
  head: string[];
  tail: string[];
}

const KANJI_ROMAJI_LENGTH = 4;
const CJK = /[㐀-鿿豈-﫿々〆]/;

function expectationOf(rawText: string): WordExpectation {
  const text = rawText.trim();

  const alphanumeric = text.replace(/[^\p{L}\p{N}]/gu, '');
  if (/^[\p{Script=Latin}\p{N}]+$/u.test(alphanumeric) && alphanumeric) {
    const reading = alphanumeric.toLowerCase();
    return { readings: [reading], estimate: reading.length, head: [], tail: [] };
  }

  const kana = kanaToRomaji(text);
  if (kana) {
    return {
      readings: kana,
      estimate: Math.min(...kana.map((reading) => reading.length)),
      head: [],
      tail: [],
    };
  }

  let estimate = 0;
  for (const c of Array.from(text)) {
    if (CJK.test(c)) estimate += KANJI_ROMAJI_LENGTH;
    else if (SILENT.test(c)) continue;
    else estimate += (kanaToRomaji(c)?.[0] ?? c).length;
  }
  const headRun = /^[ぁ-ヿー]+/.exec(text)?.[0];
  const tailRun = /[ぁ-ヿー]+$/.exec(text)?.[0];
  return {
    readings: [],
    estimate: Math.max(1, estimate),
    head: (headRun && kanaToRomaji(headRun)) || [],
    tail: (tailRun && kanaToRomaji(tailRun)) || [],
  };
}

// ─── Alignment ────────────────────────────────────────────────────────────────

const MAX_WORDS = 48;
const MAX_CHARS = 480;
/** Above this average cost per word, the alignment is a guess and is not used. */
const MAX_COST_PER_WORD = 4.5;

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

/**
 * Splits `pronunciation` among `texts` (the words or syllables of the original), one piece for
 * each. Pieces that end up with no text are left out. `index` is the position in `texts`. Returns
 * null when the line cannot be aligned with confidence.
 */
export function alignTransliterationTexts(
  texts: string[],
  pronunciation: string,
): { index: number; text: string }[] | null {
  const text = pronunciation.trim();
  const timedIndexes = texts.map((t, i) => (t.trim() ? i : -1)).filter((i) => i >= 0);
  const timed = timedIndexes.map((i) => ({ text: texts[i] }));
  if (!text || timed.length === 0 || timed.length > MAX_WORDS) return null;

  // Letters and digits are the positions; whatever lies between them (spaces, punctuation)
  // stays attached to the cut it falls in.
  const starts: number[] = [];
  const letters: string[] = [];
  for (let i = 0; i < text.length; i++) {
    if (/[\p{L}\p{N}]/u.test(text[i])) {
      starts.push(i);
      letters.push(text[i].toLowerCase());
    }
  }
  const length = letters.length;
  if (length === 0 || length > MAX_CHARS) return null;

  // A cut is at the end of a token when a space (or the end) follows the previous letter.
  const endsToken = (cut: number) =>
    cut === 0 || cut === length || /\s/.test(text.slice(starts[cut - 1] + 1, starts[cut]));

  const expectations = timed.map((word) => expectationOf(word.text));
  const n = timed.length;
  const INF = Number.POSITIVE_INFINITY;

  const segmentCost = (index: number, from: number, to: number): number => {
    const { readings, estimate, head, tail } = expectations[index];
    const size = to - from;
    const segment = letters.slice(from, to).join('');
    if (readings.length > 0) {
      return Math.min(...readings.map((reading) => levenshtein(segment, reading))) * 2;
    }

    let total = Math.abs(size - estimate) * 0.6 + (size === 0 ? 4 : 0);
    if (size > 0) {
      if (head.length > 0) {
        total += Math.min(...head.map((r) => levenshtein(segment.slice(0, r.length), r))) * 2;
      }
      if (tail.length > 0) {
        total += Math.min(...tail.map((r) => levenshtein(segment.slice(-r.length), r))) * 2;
      }
    }
    return total;
  };

  const cost: number[][] = Array.from({ length: n + 1 }, () => new Array(length + 1).fill(INF));
  const back: number[][] = Array.from({ length: n + 1 }, () => new Array(length + 1).fill(-1));
  cost[0][0] = 0;

  for (let i = 0; i < n; i++) {
    const window = Math.ceil(expectations[i].estimate * 2) + 6;
    for (let from = 0; from <= length; from++) {
      if (cost[i][from] === INF) continue;
      for (let to = from; to <= Math.min(length, from + window); to++) {
        const total =
          cost[i][from] + segmentCost(i, from, to) + (endsToken(to) ? 0 : 1);
        if (total < cost[i + 1][to]) {
          cost[i + 1][to] = total;
          back[i + 1][to] = from;
        }
      }
    }
  }

  if (cost[n][length] === INF || cost[n][length] / n > MAX_COST_PER_WORD) return null;

  const cuts: number[] = new Array(n + 1);
  cuts[n] = length;
  for (let i = n; i > 0; i--) cuts[i - 1] = back[i][cuts[i]];

  const result: { index: number; text: string }[] = [];
  for (let i = 0; i < n; i++) {
    if (cuts[i + 1] <= cuts[i]) continue;
    const begin = i === 0 || cuts[i] === 0 ? 0 : starts[cuts[i]];
    const end = cuts[i + 1] === length ? text.length : starts[cuts[i + 1]];
    const piece = text.slice(begin, end);
    result.push({
      index: timedIndexes[i],
      text: /\s$/.test(piece) ? `${piece.trim()} ` : piece.trim(),
    });
  }
  return result;
}
