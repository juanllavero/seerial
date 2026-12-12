import type { PlayBackInfo } from '@seerial/domain';
import type { GetLibraryUseCase } from '@/api/v1/libraries/application/usecases/GetLibraryUseCase';
import { getMediaInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/mediaInfo';
import { findMusicExtras } from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { messages } from '@/config/messages';
import type { FindCollectionByIdUseCase } from './FindCollectionByIdUseCase';

/** The tracks of an extra: it is a plain file, the library knows nothing about it. */
export class GetMusicExtraPlaybackInfoUseCase {
  constructor(
    private readonly findCollection: FindCollectionByIdUseCase,
    private readonly getLibrary: GetLibraryUseCase,
  ) {}

  async execute(collectionId: string, filePath: string): Promise<PlayBackInfo> {
    // Only the files that are extras of the collection are read
    const extra = (await findMusicExtras(collectionId)).find(({ src }) => src === filePath);
    if (!extra) throw new NotFoundException(messages.errors.notFound.file);

    const mediaInfoData = await getMediaInfo(extra.src, false);
    if (!mediaInfoData) throw new NotFoundException(messages.errors.notFound.mediaInfo);

    const collection = await this.findCollection.execute(collectionId);
    const libraryId = collection?.albums[0]?.libraryId;
    const library = libraryId ? await this.getLibrary.execute(libraryId) : null;
    const subsMode = library?.subsMode || 'autoSubs';

    return {
      title: extra.title,
      subtitle: extra.subtitle,
      mediaInfoData,
      playBackConfig: {
        preferAudioLan: library?.preferAudioLan || '',
        preferSubLan: library?.preferSubLan || '',
        // The subtitles are what a lyrics video is for: on, unless they are only chosen by hand
        subsMode: extra.type === 'lyrics' && subsMode !== 'manualSubs' ? 'alwaysSubs' : subsMode,
      },
    };
  }
}
