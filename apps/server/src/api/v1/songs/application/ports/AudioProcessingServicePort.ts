export interface AudioProcessingServicePort {
  getStreamableAudioPath(
    originalPath: string,
    isWeb: boolean,
    forceTranscode?: boolean,
  ): Promise<string>;
  streamFile(filePath: string, req: unknown, res: unknown): void;
}
