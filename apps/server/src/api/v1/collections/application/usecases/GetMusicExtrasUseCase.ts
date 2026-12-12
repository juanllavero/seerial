import type { VideoExtractionServicePort } from '@/api/v1/videos/application/ports/VideoExtractionServicePort';
import { findMusicExtras } from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import type { MusicExtrasDTO } from '../dtos/CollectionDTOs';

export class GetMusicExtrasUseCase {
  constructor(private readonly videoExtraction: VideoExtractionServicePort) {}

  async execute(collectionId: string): Promise<MusicExtrasDTO[]> {
    const extras = await findMusicExtras(collectionId);
    const thumbnails = await this.videoExtraction.getFileThumbnails(extras.map(({ src }) => src));

    return extras.map((extra, index) => ({ ...extra, ...thumbnails[index] }));
  }
}
