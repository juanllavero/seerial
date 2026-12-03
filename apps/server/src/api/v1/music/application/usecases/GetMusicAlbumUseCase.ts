import type { MusicAlbumDetail } from '@seerial/domain';
import type { MusicQueriesPort } from '../ports/MusicQueriesPort';

export class GetMusicAlbumUseCase {
  constructor(private queries: MusicQueriesPort) {}

  execute(albumId: string): Promise<MusicAlbumDetail | null> {
    return this.queries.getAlbum(albumId);
  }
}
