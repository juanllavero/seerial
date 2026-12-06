import type { ClientConstraints, PlaybackMode } from '../services/PlaybackPlan';

export interface OpenSessionParams {
  userId: string;
  filePath: string;
  /** ffprobe stream index */
  audioTrack?: number;
  constraints: ClientConstraints;
  /** The user may not have the video re-encoded */
  allowTranscoding: boolean;
  /** Session of the same player that this one replaces */
  replaces?: string;
}

export interface OpenedSession {
  mode: PlaybackMode;
  /** kbps of what is sent, 0 when unknown */
  bitrate: number;
  /** kbps of the original file */
  sourceBitrate: number;
  /** Only when the video needs processing */
  sessionId?: string;
}

export interface SessionSubtitle {
  ready: boolean;
  /** Name of the file under the session, once ready */
  file?: string;
}

export interface VideoTranscodingServicePort {
  openSession(params: OpenSessionParams): Promise<OpenedSession>;
  /**
   * Changes the bitrate (and with it the resolution) of the segments not sent yet, of a session
   * that transcodes. The player goes on without noticing. Returns the kbps now being sent.
   */
  changeQuality(sessionId: string, userId: string, maxBitrate: number): number;
  getPlaylist(sessionId: string): string;
  /** Path of a segment, encoding it first when needed. */
  getSegment(sessionId: string, index: number): Promise<string>;
  /** Extracts a subtitle track of the file in the background. */
  prepareSubtitle(sessionId: string, userId: string, streamIndex: number): Promise<SessionSubtitle>;
  getSubtitlePath(sessionId: string, file: string): string;
  closeSession(sessionId: string, userId: string): void;
}
