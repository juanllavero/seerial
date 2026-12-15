/** Types of extra that can be the video of a song, the preferred one first */
const MUSIC_VIDEO_TYPES = ['video', 'lyrics'];

/** "(feat. X)", "[Remastered 2011]": part of the title of a song, not of the name of its video */
const CREDITS = /[([][^)\]]*\b(?:feat|ft|featuring|remaster(?:ed)?)\b[^)\]]*[)\]]/gi;
/** Scripts written without spaces between words */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

/** A title reduced to its words: no case, accents nor punctuation. */
export function normalizeTitle(title: string): string {
  return (
    title
      .replace(CREDITS, ' ')
      .normalize('NFKD')
      // Accents of the latin letters: the marks of other scripts change the letter
      .replace(/[\u0300-\u036f]/g, '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/['’`´]/g, '')
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
      .trim()
  );
}

/** The title is inside the name, as whole words. */
export function containsTitle(name: string, title: string): boolean {
  return UNSPACED.test(title) ? name.includes(title) : ` ${name} `.includes(` ${title} `);
}

/**
 * The music video of each song that has one: an extra whose title is the one of the song, or has it
 * inside. An exact title wins, then a video over a lyrics video, then the shortest name. A video
 * named exactly after another song of the list is only of that one.
 */
export function matchMusicVideos<T extends { title: string; type: string }>(
  songs: { id?: string; title: string }[],
  extras: T[],
): (T & { songId: string })[] {
  const videos = extras
    .filter((extra) => MUSIC_VIDEO_TYPES.includes(extra.type))
    .map((extra) => ({ extra, name: normalizeTitle(extra.title) }));
  const titles = new Set(songs.map((song) => normalizeTitle(song.title)));

  return songs.flatMap((song) => {
    const title = normalizeTitle(song.title);
    if (!song.id || !title) return [];

    const [best] = videos
      .filter(({ name }) => name === title || (!titles.has(name) && containsTitle(name, title)))
      .sort(
        (a, b) =>
          Number(b.name === title) - Number(a.name === title) ||
          MUSIC_VIDEO_TYPES.indexOf(a.extra.type) - MUSIC_VIDEO_TYPES.indexOf(b.extra.type) ||
          a.name.length - b.name.length,
      );

    return best ? [{ ...best.extra, songId: song.id }] : [];
  });
}
