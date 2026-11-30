import type { SourceCandidate } from '../services/SourceMatching';

/** Where the audio of catalog tracks comes from (YouTube through yt-dlp today) */
export interface ExternalAudioSourcePort {
  search(query: string, count: number): Promise<SourceCandidate[]>;
  /** Downloads the audio of a video into `folder`; returns the file path */
  download(videoId: string, folder: string): Promise<string>;
}
