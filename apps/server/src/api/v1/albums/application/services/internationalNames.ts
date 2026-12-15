import { getAudioInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo';

/** Scripts whose texts are replaced by the international name of the catalogs */
const ASIAN_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export const hasAsianScript = (text: string | null | undefined): boolean =>
  !!text && ASIAN_SCRIPT.test(text);

/** The catalog name has to be an improvement: different, and not in those scripts as well */
export const better = (current: string, international: string) =>
  hasAsianScript(current) &&
  !!international &&
  !hasAsianScript(international) &&
  current !== international;

/** Kinds of version that a title may name: a song and its instrumental are different songs */
const VERSIONS: [string, RegExp][] = [
  [
    'instrumental',
    /instrumental|\binst\b|off[ -]?vocal|karaoke|オフ?ボーカル|カラオケ|インスト|伴奏|반주/i,
  ],
  ['cover', /\bcover\b|カバー/i],
  ['remix', /remix|\bmix\b|リミックス|ミックス/i],
  ['live', /\blive\b|ライブ|ライヴ|라이브/i],
  ['acoustic', /acoustic|アコースティック|アコギ/i],
  ['demo', /\bdemo\b|デモ/i],
];

export function versionsOf(title: string): string[] {
  return VERSIONS.filter(([, pattern]) => pattern.test(title)).map(([name]) => name);
}

/** The title of a catalog names a version (an instrumental, a cover…) that the library one does not */
export function isOtherVersion(localTitle: string, catalogTitle: string): boolean {
  const wanted = versionsOf(localTitle);
  return versionsOf(catalogTitle).some((version) => !wanted.includes(version));
}

/**
 * A title in latin letters that names a version, which may have been taken from the wrong release
 * (an earlier matching mistook the song for its instrumental): the title of the file is the proof.
 */
export const isSuspectTitle = (title: string): boolean =>
  !hasAsianScript(title) && versionsOf(title).length > 0;

/** The title that the file itself says, when it is in one of the Asian scripts */
export async function originalAsianTitle(fileSrc: string): Promise<string | null> {
  const title = (await getAudioInfo(fileSrc))?.title;
  return title && hasAsianScript(title) ? title : null;
}
