import { isLosslessCodec, type MusicStreamRequest } from '@seerial/domain';
import type { MobileAudioServicePort } from '@/api/v1/music/application/ports/MobileAudioServicePort';
import type {
  PreparedMobileStream,
  PrepareMobileStreamUseCase,
} from '@/api/v1/music/application/usecases/PrepareMobileStreamUseCase';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import logger from '@/utils/logger';
import type { CatalogProviderPort } from '../../application/ports/CatalogProviderPort';
import type { LibraryMatcherPort } from '../../application/ports/LibraryMatcherPort';
import { TaskPriority } from '../../application/services/PriorityTaskQueue';
import type { ExternalAudioService } from './ExternalAudioService';
import { HLS_MIME_TYPE } from './GrowingAudio';

const streamLogger = logger.child({ category: 'CatalogStream' });

/** Songs downloaded in advance */
const MAX_PREFETCH = 3;
/** Songs whose source is searched in advance (the slowest step after the download) */
const MAX_RESOLVE = 10;

/**
 * Streams of catalog tracks: the library version when the user already has the song (with its
 * quality and Dolby Atmos), the YouTube audio otherwise (like YouTube Music).
 */
export class CatalogStreamService {
  constructor(
    private readonly catalog: CatalogProviderPort,
    private readonly matcher: LibraryMatcherPort,
    private readonly audio: ExternalAudioService,
    private readonly mobileAudio: MobileAudioServicePort,
    private readonly prepareLibraryStream: () => PrepareMobileStreamUseCase,
  ) {}

  async prepare(
    catalogTrackId: string,
    request: MusicStreamRequest,
    allowed: string[] | null,
  ): Promise<PreparedMobileStream> {
    const track = await this.catalog.getTrack(catalogTrackId);
    if (!track) throw new NotFoundException('Track not found in the catalog');

    const [matched] = await this.matcher.matchTracks([track], allowed);
    if (matched?.libraryMatch?.songId) {
      const local = await this.prepareLibraryStream().execute(matched.libraryMatch.songId, request);
      if (local) return local;
    }

    const audio = await this.audio.getPlayableAudio(track, TaskPriority.play);
    if ('growing' in audio) {
      // Still downloading: always AAC in M4A, which every client plays untouched. iOS gets it as
      // HLS, the only way it starts before having the whole file
      const hls = audio.growing.segmented && (request.profile ?? 'ios') === 'ios';
      return {
        path: audio.growing.path,
        mode: 'passthrough',
        codec: 'aac',
        container: 'm4a',
        channels: 2,
        mimeType: hls ? HLS_MIME_TYPE : 'audio/mp4',
        variant: 'original',
        isAtmos: false,
        isLossless: false,
      };
    }
    const prepared = await this.mobileAudio.prepare(audio.file, request.profile ?? 'ios');
    return {
      ...prepared,
      variant: 'original',
      isAtmos: false,
      isLossless: isLosslessCodec(prepared.codec),
    };
  }

  /**
   * Gets songs likely to be played soon ready: the first ones are downloaded, the next ones only
   * get their source searched.
   */
  prefetch(catalogTrackIds: string[]): void {
    for (const [index, id] of catalogTrackIds.slice(0, MAX_RESOLVE).entries()) {
      void (async () => {
        const track = await this.catalog.getTrack(id);
        if (!track) return;
        const [matched] = await this.matcher.matchTracks([track], null);
        if (matched?.libraryMatch) return;
        if (index < MAX_PREFETCH) await this.audio.getAudioFile(track, TaskPriority.prefetch);
        else await this.audio.resolveSource(track, TaskPriority.library);
      })().catch((error: unknown) =>
        streamLogger.warn(
          { err: error instanceof Error ? error.message : error, id },
          'Prefetch failed',
        ),
      );
    }
  }
}
