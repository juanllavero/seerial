export interface UpdateSongDTO {
  title?: string;
  codec?: string;
  hasDolbyAtmos?: boolean;
  atmosFileSrc?: string | null;
  atmosMatchGainDb?: number | null;
  loudnessLufs?: number | null;
  volumeGainDb?: number | null;
  trackNumber?: number;
  discNumber?: number;
  artists?: string[];
  composers?: string[];
  duration?: number;
  fileSrc?: string;
}

export interface LyricsResponse {
  message: string;
  path: string;
}

export interface SongUrlDTO {
  filePath: string;
  localId?: string;
  expiresIn?: number | string;
}

export interface ReorderLiveVersionsDTO {
  /** The live versions of the song, in their new order */
  versions: { src: string; start?: number }[];
}

export interface SaveLyricFileBodyDTO {
  format: 'ttml' | 'lrc';
  role: 'original' | 'translation' | 'pronunciation';
  /** Only for translations (`es`, `en`, `pt-BR`...) */
  language?: string;
  content: string;
}
