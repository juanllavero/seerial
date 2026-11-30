export interface LyricsQuery {
  title: string;
  artist: string;
  album?: string | null;
  /** Seconds */
  duration: number;
}

export interface ExternalLyrics {
  /** LRC text with timestamps, when available */
  synced: string | null;
  plain: string | null;
}

/** Lyrics of songs that are not in the library (LRCLIB today) */
export interface LyricsProviderPort {
  find(query: LyricsQuery): Promise<ExternalLyrics | null>;
}
