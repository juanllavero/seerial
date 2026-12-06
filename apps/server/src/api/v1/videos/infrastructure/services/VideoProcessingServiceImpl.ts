import path from 'node:path';
import type { Readable } from 'node:stream';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import { fileSystemService } from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  getSystemAllowedPaths,
  sanitizeVideoPath,
} from '@/api/v1/shared/infrastructure/services/SanitizationService';
import {
  BadRequestException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { serveFileWithRanges } from '@/api/v1/shared/infrastructure/web/http/RangeFileResponder';
import { messages } from '@/config/messages';
import type { VideoProcessingServicePort } from '../../application/ports/VideoProcessingServicePort';

export class VideoProcessingServiceImpl implements VideoProcessingServicePort {
  streamDirectVideoFile(req: ExpressRequest, res: ExpressResponse): void {
    const { path: videoPath } = req.videoParams;

    try {
      const sanitizedVideoPath = sanitizeVideoPath(
        videoPath,
        getSystemAllowedPaths(),
        true, // Must exist
      );

      if (!fileSystemService.existsSync(sanitizedVideoPath)) {
        throw new NotFoundException(messages.errors.notFound.video);
      }

      const stat = fileSystemService.getFileStatsSync(sanitizedVideoPath);
      if (!stat) {
        throw new NotFoundException(messages.errors.notFound.video);
      }
      const ext = path.extname(sanitizedVideoPath).toLowerCase();

      serveFileWithRanges({
        req,
        res,
        size: stat.size,
        contentType: this.getVideoContentType(ext),
        headers: { 'Cross-Origin-Resource-Policy': 'cross-origin' },
        open: (range) => fileSystemService.createReadStream(sanitizedVideoPath, range) as Readable,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : `Invalid video path: ${videoPath}`;
      throw new BadRequestException(message);
    }
  }

  private getVideoContentType(ext: string): string {
    const typeMap: Record<string, string> = {
      '.mkv': 'video/x-matroska',
      '.m2ts': 'video/MP2T',
      '.mp4': 'video/mp4',
      '.webm': 'video/webm',
      '.avi': 'video/avi',
      '.mov': 'video/quicktime',
    };
    return typeMap[ext] || 'video/mp4'; // Fallback to MP4
  }
}
