import type { MusicClientProfile, MusicStreamMode } from '@seerial/domain';

export interface PreparedAudio {
  /** File to stream: the original one, or a converted copy in the cache */
  path: string;
  mode: MusicStreamMode;
  codec: string;
  container: string;
  channels: number;
  mimeType: string;
}

/** Turns a library audio file into something the given mobile client can play natively. */
export interface MobileAudioServicePort {
  prepare(filePath: string, profile: MusicClientProfile): Promise<PreparedAudio>;
}
