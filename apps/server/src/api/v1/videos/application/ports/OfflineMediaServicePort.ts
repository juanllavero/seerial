export type OfflineQuality = 'original' | '2160p' | '1080p' | '720p';

export interface OfflineOption {
  quality: OfflineQuality;
  /** Bytes, estimated for the converted ones */
  size: number;
}

export type OfflineJobStatus = 'queued' | 'processing' | 'ready' | 'error';

export interface OfflineJob {
  id: string;
  status: OfflineJobStatus;
  /** 0 to 1 */
  progress: number;
  /** Bytes, once ready */
  size: number;
  /** Converted file, once ready */
  file?: string;
  /** New stream index of each audio and subtitle track, by its index in the original */
  tracks: Record<string, number>;
}

export interface OfflineMediaServicePort {
  getOptions(file: string): Promise<OfflineOption[]>;
  /** Converts the file in the background. The same request returns the same job. */
  createJob(userId: string, file: string, quality: OfflineQuality): Promise<OfflineJob>;
  getJob(jobId: string, userId: string): OfflineJob;
  deleteJob(jobId: string, userId: string): void;
}
