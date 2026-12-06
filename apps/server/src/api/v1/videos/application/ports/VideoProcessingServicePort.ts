import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';

export interface VideoProcessingServicePort {
  streamDirectVideoFile(req: ExpressRequest, res: ExpressResponse): void;
}
