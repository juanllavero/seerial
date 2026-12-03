import type { MusicAlbumSummary } from '@seerial/domain';
import type { MusicQueriesPort } from '../ports/MusicQueriesPort';

export class GetMusicAlbumsUseCase {
  constructor(private queries: MusicQueriesPort) {}

  execute(allowedLibraryIds: string[] | null): Promise<MusicAlbumSummary[]> {
    return this.queries.getAlbums(allowedLibraryIds);
  }
}
