import type { PlayListRepositoryPort } from '../ports/PlayListRepositoryPort';

export class ReorderPlayListsUseCase {
  constructor(private playlistRepo: PlayListRepositoryPort) {}

  async execute(orderedPlayListIds: string[]): Promise<boolean> {
    return this.playlistRepo.reorderPlayLists(orderedPlayListIds);
  }
}
