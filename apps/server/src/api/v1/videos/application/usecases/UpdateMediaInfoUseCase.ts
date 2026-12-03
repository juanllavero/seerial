import type { Video } from '@seerial/domain';
import { getMediaInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/mediaInfo';
import {
  ExternalSubtitlesService,
  externalSubtitlesKey,
} from '@/api/v1/shared/infrastructure/services/ExternalSubtitlesService';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { messages } from '@/config/messages';
import type { VideoRepositoryPort } from '../ports/VideosRepositoryPort';

export class UpdateMediaInfoUseCase {
  constructor(private videoRepo: VideoRepositoryPort) {}

  async execute(id: string): Promise<Video> {
    const video = await this.videoRepo.findById(id);

    if (!video) {
      throw new NotFoundException(messages.errors.notFound.file);
    }

    const mediaInfo = await getMediaInfo(video.fileSrc);

    if (!mediaInfo) {
      throw new NotFoundException(messages.errors.notFound.mediaInfo);
    }

    const externalFilesChanged =
      externalSubtitlesKey(video.subtitleTracks) !== externalSubtitlesKey(mediaInfo.subtitleTracks);

    video.mediaInfo = mediaInfo.mediaInfo;
    video.videoTracks = mediaInfo.videoTracks;
    video.subtitleTracks = mediaInfo.subtitleTracks;
    video.audioTracks = mediaInfo.audioTracks;
    video.chapters = mediaInfo.chapters;
    video.runtime = mediaInfo.duration;

    const updated = await this.videoRepo.update(video.id, video);
    if (!externalFilesChanged) return updated;

    // New subtitle files are shown by default: the default tracks are chosen again
    return { ...updated, ...(await ExternalSubtitlesService.afterChange(video.id, mediaInfo.subtitleTracks)) };
  }
}
