import { containsTitle, normalizeTitle } from './musicVideoMatch';

/** A video that may have live performances of songs: an extra or a movie of the collection */
export interface LiveSource {
  src: string;
  title: string;
  year?: number;
  /** Type of the extra, when the video is one */
  extraType?: string;
  extraSubtitle?: string;
  /** Id of the video, when the source is a movie's */
  videoId?: string;
  hasDolbyAtmos?: boolean;
  /** Extras named after a song ("Song-live") are a performance of it as a whole */
  wholeFileMatches: boolean;
  chapters: { title: string; time: number }[];
  /** Seconds */
  duration: number;
}

export interface LiveMatch {
  songId: string;
  source: LiveSource;
  chapter?: { title: string; start: number; end: number };
}

interface SongNames {
  id?: string;
  title: string;
  originalTitle?: string | null;
}

/** What each song is called: the international title first (the one of the chapters), then the file's */
const namesOf = (song: SongNames) =>
  [...new Set([song.title, song.originalTitle].map((name) => normalizeTitle(name ?? '')))].filter(
    Boolean,
  );

const mentions = (name: string, names: string[]) =>
  names.some((title) => containsTitle(name, title));

/**
 * The live performances of the songs: the chapters whose name has the title of a song (international
 * or original), and the whole videos named after a song. A chapter lasts until the next one.
 * Of two songs whose titles are in the name, one inside the other ("Time" and "Time After Time"),
 * only the longer one counts.
 */
export function matchLiveVersions(songs: SongNames[], sources: LiveSource[]): LiveMatch[] {
  const named = songs.flatMap((song) => (song.id ? [{ id: song.id, names: namesOf(song) }] : []));
  const matches: LiveMatch[] = [];

  for (const source of sources) {
    const chapters = source.chapters.toSorted((a, b) => a.time - b.time);
    const found = new Set<string>();

    chapters.forEach((chapter, index) => {
      const name = normalizeTitle(chapter.title);
      if (!name) return;

      const candidates = named.filter((song) => mentions(name, song.names));
      // "Time" is not in "Time After Time" when that one is also a song of the list
      const songsOfChapter = candidates.filter(
        (song) =>
          !candidates.some(
            (other) =>
              other !== song &&
              other.names.some((longer) =>
                song.names.every((short) => longer !== short && containsTitle(longer, short)),
              ),
          ),
      );

      const start = chapter.time;
      const end = chapters[index + 1]?.time ?? source.duration;
      if (!(end > start)) return;

      for (const song of songsOfChapter) {
        found.add(song.id);
        matches.push({
          songId: song.id,
          source,
          chapter: { title: chapter.title, start, end },
        });
      }
    });

    if (!source.wholeFileMatches) continue;
    const name = normalizeTitle(source.title);
    for (const song of named) {
      // A chapter of the same video is better than the whole of it
      if (!found.has(song.id) && mentions(name, song.names)) {
        matches.push({ songId: song.id, source });
      }
    }
  }

  return matches;
}
