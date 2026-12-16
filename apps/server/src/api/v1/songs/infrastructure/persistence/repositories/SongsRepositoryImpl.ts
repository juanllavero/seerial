import { rm } from 'node:fs/promises';
import { In, IsNull } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { BaseRepository } from '@/api/v1/base-repository/BaseRepository';
import { NotFoundException } from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { messages } from '@/config/messages';
import { GenericRepositoryHelper } from '@/helpers/GenericRepositoryHelper';
import logger from '@/utils/logger';
import type { SongsRepositoryPort } from '../../../application/ports/SongsRepositoryPort';
import type { Song } from '../../../domain/Song';
import { SongModel } from '../models/SongModel';

export class SongsRepositoryImpl extends BaseRepository implements SongsRepositoryPort {
  // Generic helper for common CRUD operations
  private helper: GenericRepositoryHelper<SongModel, Song>;

  constructor() {
    super();

    // Initialize helper
    this.helper = new GenericRepositoryHelper(SongModel, {
      entityName: 'Song',
      generateShortId: true,
    });
  }

  async findById(id: string): Promise<Song | null> {
    const validatedId = this.validateId(id, 'Song ID');
    return this.helper.findById(validatedId);
  }

  async findByPath(path: string): Promise<Song | null> {
    this.validateData(path, 'Path data');
    return this.helper.findByField('fileSrc', path);
  }

  async findByAnyFilePath(path: string): Promise<Song | null> {
    this.validateData(path, 'Path data');

    for (const field of ['fileSrc', 'atmosFileSrc']) {
      const song = await this.helper.findByField(field, path);
      if (song) return song;
    }

    return null;
  }

  async findByAlbum(albumId: string): Promise<Song[]> {
    const validatedId = this.validateId(albumId, 'Album ID');
    return this.helper.findManyByField('albumId', validatedId);
  }

  async findWithoutAlbum(): Promise<Song[]> {
    return this.helper.findManyByField('albumId', IsNull());
  }

  async create(song: Partial<Song>): Promise<Song | null> {
    this.validateData(song, 'Song data');

    // Check if song already exists by ID
    if (song.id) {
      const existingSong = await this.findById(song.id);
      if (existingSong) {
        logger.info(`Song with ID ${song.id} already exists`);
        return existingSong;
      }
    }

    // Generate UUID if it doesn't exist
    const dataToCreate = {
      ...song,
      id: song.id || uuidv4().split('-')[0],
    };

    return this.helper.create(dataToCreate, true);
  }

  async update(id: string, data: Partial<Song>): Promise<Song> {
    const validatedId = this.validateId(id, 'Song ID');
    this.validateData(data, 'Update data');
    return this.helper.update(validatedId, data);
  }

  async findLiveVersionOrders(ids: string[]): Promise<Map<string, string[]>> {
    if (ids.length === 0) return new Map();

    const songs = await SongModel.find({
      where: { id: In(ids) },
      select: { id: true, liveVersionOrder: true },
    });
    return new Map(
      songs.flatMap((song) =>
        song.liveVersionOrder?.length ? [[song.id, song.liveVersionOrder] as const] : [],
      ),
    );
  }

  async setLiveVersionOrder(id: string, keys: string[]): Promise<void> {
    const validatedId = this.validateId(id, 'Song ID');
    const { affected } = await SongModel.update(
      { id: validatedId },
      { liveVersionOrder: keys },
    );
    if (affected === 0) throw new NotFoundException(messages.errors.notFound.song);
  }

  async delete(id: string): Promise<void> {
    const validatedId = this.validateId(id, 'Song ID');
    const song = await SongModel.findOne({
      where: { id: validatedId },
      select: { id: true, coverSrc: true },
    });
    await this.helper.delete(validatedId);
    // The picture saved from the file belongs only to this song
    if (song?.coverSrc) await rm(song.coverSrc, { force: true });
  }
}
