import { v4 as uuidv4 } from 'uuid';
import { BaseRepository } from '@/api/v1/base-repository/BaseRepository';
import { DatabaseManager } from '@/api/v1/shared/infrastructure/persistence/DatabaseManager';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import type { Song } from '@/api/v1/songs/domain/Song';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { messages } from '@/config/messages';
import { GenericRepositoryHelper } from '@/helpers/GenericRepositoryHelper';
import logger from '@/utils/logger';
import type { PlayListRepositoryPort } from '../../../application/ports/PlayListRepositoryPort';
import type { PlayList } from '../../../domain/PlayList';
import { PlayListItemModel } from '../models/PlayListItemModel';
import { PlayListModel } from '../models/PlayListModel';

const SONG_RELATIONS = ['items', 'items.song', 'items.song.album'];

/**
 * Exposes the songs of a playlist (loaded through its items) as a flat `songs` list.
 */
class PlayListHelper extends GenericRepositoryHelper<PlayListModel, PlayList> {
  /**
   * File order (path, numeric-aware so "2 - x" goes before "10 - y") unless the playlist
   * was manually reordered, in which case the stored position wins.
   */
  static sortItems(items: PlayListItemModel[], customOrder: boolean): PlayListItemModel[] {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    return [...items].sort((a, b) =>
      customOrder
        ? a.position - b.position
        : collator.compare(a.song?.fileSrc ?? '', b.song?.fileSrc ?? '') ||
          collator.compare(a.song?.title ?? '', b.song?.title ?? ''),
    );
  }

  protected override toDomain(model: PlayListModel): PlayList {
    const { items, library: _library, ...playList } = model;

    if (!items) return playList;

    const sorted = PlayListHelper.sortItems(items, model.customOrder);

    // Each song shows the cover of its album, or its own picture when it has no album
    const coverOf = (song: PlayListItemModel['song']) => song?.album?.coverSrc || song?.coverSrc;

    // Up to 4 different song covers, in playlist order, for the playlist card
    const images: string[] = [];
    for (const item of sorted) {
      const cover = coverOf(item.song);
      if (cover && !images.includes(cover)) images.push(cover);
      if (images.length === 4) break;
    }

    return {
      ...playList,
      images,
      songs: sorted
        .map((item) => {
          if (!item.song) return null;
          // The album is only loaded to get the cover and the year: do not send it with every song
          const { album, ...song } = item.song;
          return {
            ...song,
            coverSrc: coverOf(item.song) ?? '',
            // The album's year, or the file's own one for songs without album
            year: album?.year || song.year || '',
          } as unknown as Song;
        })
        .filter((song): song is Song => song !== null),
    };
  }
}

export class PlayListRepositoryImpl extends BaseRepository implements PlayListRepositoryPort {
  // Generic helper for common CRUD operations
  private helper: PlayListHelper;

  constructor() {
    super();

    // Initialize helper
    this.helper = new PlayListHelper(PlayListModel, {
      entityName: 'PlayList',
      generateShortId: true,
    });
  }

  /** By manual position; playlists never reordered (all zero) fall back to their title. */
  private static sortPlayLists<T extends { title: string; order?: number }>(playLists: T[]): T[] {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    return [...playLists].sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || collator.compare(a.title, b.title),
    );
  }

  async findAll(): Promise<PlayList[]> {
    return PlayListRepositoryImpl.sortPlayLists(
      await this.helper.findAll({
        relations: SONG_RELATIONS,
      }),
    );
  }

  async findById(id: string): Promise<PlayList | null> {
    const validatedId = this.validateId(id, 'PlayList ID');
    return this.helper.findById(validatedId, {
      relations: SONG_RELATIONS,
    });
  }

  async findByFolder(folder: string): Promise<PlayList | null> {
    this.validateData(folder, 'Folder');
    return this.helper.findByField('folder', folder);
  }

  async findByLibrary(libraryId: string): Promise<PlayList[]> {
    const validatedId = this.validateId(libraryId, 'Library ID');
    return PlayListRepositoryImpl.sortPlayLists(
      await this.helper.findManyByField('libraryId', validatedId),
    );
  }

  async create(playList: PlayList): Promise<PlayList> {
    this.validateData(playList, 'PlayList data');

    // Check if playlist already exists by ID
    if (playList.id) {
      const existingPlayList = await this.findById(playList.id);
      if (existingPlayList) {
        logger.info(`PlayList with ID ${playList.id} already exists`);
        return existingPlayList;
      }
    }

    // Once the playlists were reordered, a new one goes last; otherwise they stay alphabetical
    const { max } =
      (await PlayListModel.createQueryBuilder('playlist')
        .select('MAX(playlist.order)', 'max')
        .getRawOne<{ max: number | null }>()) ?? {};

    // Generate UUID if it doesn't exist
    const dataToCreate = {
      ...playList,
      id: playList.id || uuidv4().split('-')[0],
      order: playList.order ?? (max && max > 0 ? max + 1 : 0),
    };

    return this.helper.create(dataToCreate, true);
  }

  async update(id: string, data: Partial<PlayList>): Promise<PlayList> {
    const validatedId = this.validateId(id, 'PlayList ID');
    this.validateData(data, 'Update data');
    return this.helper.update(validatedId, data);
  }

  async delete(id: string): Promise<void> {
    const validatedId = this.validateId(id, 'PlayList ID');
    return this.helper.delete(validatedId);
  }

  async addSongToPlaylist(playlistId: string, songId: string): Promise<void> {
    const validated = this.validateIds({ playlistId, songId });

    if (!(await PlayListModel.existsBy({ id: validated.playlistId }))) {
      throw new NotFoundException(messages.errors.notFound.playlist);
    }
    if (!(await SongModel.existsBy({ id: validated.songId }))) {
      throw new NotFoundException(messages.errors.notFound.song);
    }

    // Check if relation already exists
    const existingRelation = await PlayListItemModel.findOne({
      where: {
        playlistId: validated.playlistId,
        songId: validated.songId,
      },
    });

    if (existingRelation) {
      logger.info(`Song ${songId} is already in playlist ${playlistId}`);
      return;
    }

    // New songs go last when the playlist has a manual order
    const last = await PlayListItemModel.findOne({
      where: { playlistId: validated.playlistId },
      order: { position: 'DESC' },
      select: { id: true, position: true },
    });

    const newRelationData = {
      playlistId: validated.playlistId,
      songId: validated.songId,
      position: last ? last.position + 1 : 0,
    };

    await this.helper.createRelationship(PlayListItemModel, newRelationData, true);
  }

  async reorderPlayLists(orderedPlayListIds: string[]): Promise<boolean> {
    const current = PlayListRepositoryImpl.sortPlayLists(
      await PlayListModel.find({ select: { id: true, title: true, order: true } }),
    ).map((playList) => playList.id);

    // Playlists missing from the request keep their current relative order, after the listed ones
    const known = new Set(current);
    const requested = [...new Set(orderedPlayListIds)].filter((id) => known.has(id));
    const finalOrder = [...requested, ...current.filter((id) => !requested.includes(id))];

    await PlayListModel.getRepository().manager.transaction(async (manager) => {
      for (const [order, id] of finalOrder.entries()) {
        await manager.update(PlayListModel, { id }, { order });
      }
    });

    return true;
  }

  async reorderSongs(playlistId: string, orderedSongIds: string[]): Promise<boolean> {
    const validatedId = this.validateId(playlistId, 'PlayList ID');
    const dataSource = DatabaseManager.getDataSource();

    const items = await PlayListItemModel.find({
      where: { playlistId: validatedId },
      relations: ['song'],
    });
    if (items.length === 0 && !(await PlayListModel.existsBy({ id: validatedId }))) {
      throw new NotFoundException(messages.errors.notFound.playlist);
    }

    // Songs missing from the request keep their current relative order, after the listed ones
    const current = PlayListHelper.sortItems(
      items,
      (
        await PlayListModel.findOne({
          where: { id: validatedId },
          select: { id: true, customOrder: true },
        })
      )?.customOrder ?? false,
    ).map((item) => item.songId);
    const known = new Set(current);
    const requested = [...new Set(orderedSongIds)].filter((id) => known.has(id));
    const finalOrder = [...requested, ...current.filter((id) => !requested.includes(id))];

    await dataSource.transaction(async (manager) => {
      for (const [position, songId] of finalOrder.entries()) {
        await manager.update(PlayListItemModel, { playlistId: validatedId, songId }, { position });
      }
      await manager.update(PlayListModel, { id: validatedId }, { customOrder: true });
    });

    return true;
  }

  async removeSongFromPlaylist(playlistId: string, songId: string): Promise<void> {
    const validated = this.validateIds({ playlistId, songId });

    const whereCondition = {
      playlistId: validated.playlistId,
      songId: validated.songId,
    };

    await this.helper.deleteRelationship(PlayListItemModel, whereCondition);
  }
}
