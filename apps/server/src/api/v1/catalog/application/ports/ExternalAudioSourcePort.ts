import type { SourceCandidate } from '../services/SourceMatching';

export interface DownloadStart {
  /** File being written */
  path: string;
  /** Final size, or null when unknown */
  totalBytes: number | null;
  /** Fragmented MP4 (AAC), which can be played from its first bytes */
  streamable: boolean;
}

/** Where the audio of catalog tracks comes from (YouTube through yt-dlp today) */
export interface ExternalAudioSourcePort {
  search(query: string, count: number): Promise<SourceCandidate[]>;
  /**
   * Downloads the audio of a video into `folder`; returns the file path. The file is written
   * sequentially as it arrives, so `onStart` lets it be played before it is complete.
   */
  download(
    videoId: string,
    folder: string,
    onStart?: (info: DownloadStart) => void,
  ): Promise<string>;
}
