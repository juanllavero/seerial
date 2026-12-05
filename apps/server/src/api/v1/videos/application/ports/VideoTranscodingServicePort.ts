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
  getPlaylist(sessionId: string): string;
  /** Path of a segment, encoding it first when needed. */
  getSegment(sessionId: string, index: number): Promise<string>;
  /** Extracts a subtitle track of the file in the background. */
  prepareSubtitle(sessionId: string, userId: string, streamIndex: number): Promise<SessionSubtitle>;
  getSubtitlePath(sessionId: string, file: string): string;
  closeSession(sessionId: string, userId: string): void;
}
