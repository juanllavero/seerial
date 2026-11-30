import type { MusicArtistSummary } from '@seerial/domain';
import type { MusicQueriesPort } from '../ports/MusicQueriesPort';

export class GetMusicArtistsUseCase {
  constructor(private queries: MusicQueriesPort) {}

  execute(allowedLibraryIds: string[] | null): Promise<MusicArtistSummary[]> {
    return this.queries.getArtists(allowedLibraryIds);
  }
}
