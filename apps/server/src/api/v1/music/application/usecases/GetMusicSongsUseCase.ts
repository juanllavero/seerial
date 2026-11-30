import type { MusicPage, MusicTrack } from '@seerial/domain';
import type { MusicQueriesPort } from '../ports/MusicQueriesPort';

const DEFAULT_LIMIT = 200;
const MAX_LIMIT = 1000;
const MAX_SEARCH_LENGTH = 100;

export class GetMusicSongsUseCase {
  constructor(private queries: MusicQueriesPort) {}

  execute(
    allowedLibraryIds: string[] | null,
    offset?: number,
    limit?: number,
    search?: string,
  ): Promise<MusicPage<MusicTrack>> {
    const safeOffset = Math.max(0, Math.floor(offset ?? 0));
    const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit ?? DEFAULT_LIMIT)));
    return this.queries.getSongs(allowedLibraryIds, {
      offset: safeOffset,
      limit: safeLimit,
      search: search?.slice(0, MAX_SEARCH_LENGTH),
    });
  }
}
