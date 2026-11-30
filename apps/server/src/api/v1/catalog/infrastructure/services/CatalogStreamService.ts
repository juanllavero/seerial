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

const streamLogger = logger.child({ category: 'CatalogStream' });

const MAX_PREFETCH = 3;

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

    const file = await this.audio.getAudioFile(track, TaskPriority.play);
    const prepared = await this.mobileAudio.prepare(file, request.profile ?? 'ios');
    return {
      ...prepared,
      variant: 'original',
      isAtmos: false,
      isLossless: isLosslessCodec(prepared.codec),
    };
  }

  /** Gets the next songs of the queue ready while the current one plays */
  prefetch(catalogTrackIds: string[]): void {
    for (const id of catalogTrackIds.slice(0, MAX_PREFETCH)) {
      void (async () => {
        const track = await this.catalog.getTrack(id);
        if (!track) return;
        const [matched] = await this.matcher.matchTracks([track], null);
        if (matched?.libraryMatch) return;
        await this.audio.getAudioFile(track, TaskPriority.prefetch);
      })().catch((error: unknown) =>
        streamLogger.warn(
          { err: error instanceof Error ? error.message : error, id },
          'Prefetch failed',
        ),
      );
    }
  }
}
