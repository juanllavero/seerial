export interface PlaybackSessionDTO {
  videoId: string;
  /** ffprobe stream index of the audio track to send. Without it, the first one. */
  audioTrack?: number;
  /** ffmpeg codec names the client plays. Without them, any. */
  videoCodecs?: string[];
  audioCodecs?: string[];
  /** Audio codecs the client cannot output: converted even if the rest plays */
  excludedAudioCodecs?: string[];
  /** false: the client cannot show HDR */
  hdr?: boolean;
  maxHeight?: number;
  /** kbps the connection allows */
  maxBitrate?: number;
  /** Lightest delivery to consider, for a client that already failed with a lighter one */
  minimumMode?: 'direct' | 'remux' | 'transcode';
  /** Session of the same player that this one replaces */
  replaces?: string;
}

export interface PlaybackSessionResponseDTO {
  mode: 'direct' | 'remux' | 'transcode';
  /** HLS playlist (or the file itself when direct), relative to the API */
  url: string;
  sessionId: string | null;
  /** kbps of what is sent, 0 when unknown */
  bitrate: number;
  /** kbps of the original file */
  sourceBitrate: number;
}

export interface SessionQualityDTO {
  /** kbps the connection allows */
  maxBitrate: number;
}

export interface SessionSubtitleResponseDTO {
  ready: boolean;
  url: string | null;
}

export interface SubtitleUrlDTO {
  /** Video of the library the subtitle file is next to (not for the extras of a collection). */
  videoId?: string;
  /** Extra video: path of the file, with its `collectionId`, `albumId` or `playlistId`. */
  filePath?: string;
  collectionId?: string;
  albumId?: string;
  playlistId?: string;
  /** Name of the subtitle file (the `externalFile` of the track). */
  file: string;
  expiresIn?: number | string;
}

export interface VideoVolumeGainDTO {
  filePath: string;
  /** What the file is an extra of: one of the three */
  collectionId?: string;
  albumId?: string;
  playlistId?: string;
}

export interface VideoUrlDTO {
  filePath: string;
  localId?: string;
  /** Music collection the file belongs to (its extras). Lets users stream extras that are not library videos. */
  collectionId?: string;
  /** Album or playlist whose songs the file is a video of, in the same way. */
  albumId?: string;
  playlistId?: string;
  /** Accepted for parity with the shared client request type; direct streaming ignores it. */
  start?: number;
  /** Accepted for parity with the shared client request type; direct streaming ignores it. */
  audio?: number;
  expiresIn?: number | string;
}

export interface SaveSubtitleFileDTO {
  /** Video of the library the subtitle file is next to. */
  videoId?: string;
  /** Extra video: path of the file, with its `collectionId`, `albumId` or `playlistId`. */
  filePath?: string;
  collectionId?: string;
  albumId?: string;
  playlistId?: string;
  /** Language (and flags) in the name of the file: `es` for `<video>.es.srt` */
  suffix: string;
  /** The SRT */
  content: string;
}
