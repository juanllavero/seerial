import type { MusicArtistDetail } from '@seerial/domain';
import type { MusicQueriesPort } from '../ports/MusicQueriesPort';

export class GetMusicArtistUseCase {
  constructor(private queries: MusicQueriesPort) {}

  execute(artistId: string, allowedLibraryIds: string[] | null): Promise<MusicArtistDetail | null> {
    return this.queries.getArtist(artistId, allowedLibraryIds);
  }
}
