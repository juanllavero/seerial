export interface OfflineOptionDTO {
  quality: 'original' | '2160p' | '1080p' | '720p';
  /** Bytes, estimated for the converted ones */
  size: number;
}

export interface OfflineRequestDTO {
  quality: 'original' | '2160p' | '1080p' | '720p';
}

export interface OfflineFileDTO {
  /** Converting: ask the job until it is ready. null when the file can be downloaded right away. */
  jobId: string | null;
  status: 'queued' | 'processing' | 'ready' | 'error';
  /** Of the conversion, 0 to 1 */
  progress: number;
  /** Where to download it from, once ready. Relative to the API, valid for a day. */
  url: string | null;
  size: number;
  extension: string;
  /** New stream index of each audio and subtitle track, by its index in the original */
  tracks: { [original: string]: number };
}
