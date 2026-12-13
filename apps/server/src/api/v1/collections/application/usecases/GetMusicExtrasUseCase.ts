import type { VideoExtractionServicePort } from '@/api/v1/videos/application/ports/VideoExtractionServicePort';
import {
  type FoundExtra,
  findMusicExtras,
  findPlayListExtras,
} from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import type { MusicExtrasDTO } from '../dtos/CollectionDTOs';

export class GetMusicExtrasUseCase {
  constructor(private readonly videoExtraction: VideoExtractionServicePort) {}

  async execute(collectionId: string): Promise<MusicExtrasDTO[]> {
    return this.withThumbnails(await findMusicExtras(collectionId));
  }

  async executeForPlayList(playlistId: string): Promise<MusicExtrasDTO[]> {
    return this.withThumbnails(await findPlayListExtras(playlistId));
  }

  private async withThumbnails(extras: FoundExtra[]): Promise<MusicExtrasDTO[]> {
    const thumbnails = await this.videoExtraction.getFileThumbnails(extras.map(({ src }) => src));

    return extras.map((extra, index) => ({ ...extra, ...thumbnails[index] }));
  }
}
