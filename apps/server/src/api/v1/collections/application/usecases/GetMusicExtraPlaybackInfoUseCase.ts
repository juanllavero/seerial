import type { ExtrasOwner, PlayBackInfo } from '@seerial/domain';
import type { FindAlbumByIdUseCase } from '@/api/v1/albums/application/usecases/FindAlbumByIdUseCase';
import type { GetLibraryUseCase } from '@/api/v1/libraries/application/usecases/GetLibraryUseCase';
import type { FindPlayListByIdUseCase } from '@/api/v1/playlists/application/usecases/FindPlayListByIdUseCase';
import { getMediaInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/mediaInfo';
import { findExtrasOf } from '@/api/v1/shared/infrastructure/services/MediaDetailsService';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { messages } from '@/config/messages';
import type { FindCollectionByIdUseCase } from './FindCollectionByIdUseCase';

/** The tracks of an extra: it is a plain file, the library knows nothing about it. */
export class GetMusicExtraPlaybackInfoUseCase {
  constructor(
    private readonly findCollection: FindCollectionByIdUseCase,
    private readonly getLibrary: GetLibraryUseCase,
    private readonly findAlbum: FindAlbumByIdUseCase,
    private readonly findPlayList: FindPlayListByIdUseCase,
  ) {}

  async execute(owner: ExtrasOwner, filePath: string): Promise<PlayBackInfo> {
    // Only the files that are extras of the owner are read
    const extra = (await findExtrasOf(owner)).find(({ src }) => src === filePath);
    if (!extra) throw new NotFoundException(messages.errors.notFound.file);

    const mediaInfoData = await getMediaInfo(extra.src, false);
    if (!mediaInfoData) throw new NotFoundException(messages.errors.notFound.mediaInfo);

    const libraryId = await this.findLibraryId(owner);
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

  private async findLibraryId({ collectionId, albumId, playlistId }: ExtrasOwner) {
    if (collectionId) {
      return (await this.findCollection.execute(collectionId))?.albums[0]?.libraryId;
    }
    if (albumId) return (await this.findAlbum.execute(albumId))?.libraryId;
    return playlistId ? (await this.findPlayList.execute(playlistId))?.libraryId : undefined;
  }
}
