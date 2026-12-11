import type { ArtistsRepositoryPort } from '@/api/v1/artists/application/ports/ArtistsRepositoryPort';
import type { LibrariesRepositoryPort } from '@/api/v1/libraries/application/ports/LibrariesRepositoryPort';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';
import logger from '@/utils/logger';
import type { Album } from '../../domain/Album';
import type { AlbumsRepositoryPort } from '../ports/AlbumsRepositoryPort';
import type {
  AlbumFacts,
  AlbumQuery,
  AlbumTexts,
  MusicMetadataPort,
} from '../ports/MusicMetadataPort';
import { isSameArtist } from '../services/albumMatching';

const metadataLogger = logger.child({ category: 'Music metadata' });

/** Albums of a collection completed at the same time */
const COLLECTION_CONCURRENCY = 3;

type SaveCover = (albumId: string, url: string) => Promise<unknown>;

/**
 * Completes an album and its artist with online information, the first time it is asked for. Only
 * empty fields are filled: what the files say and what the user wrote stay.
 */
export class EnrichAlbumUseCase {
  /** An album being completed is not asked for twice */
  private readonly running = new Map<string, Promise<Album | null>>();

  constructor(
    private albumsRepo: AlbumsRepositoryPort,
    private artistsRepo: ArtistsRepositoryPort,
    private librariesRepo: LibrariesRepositoryPort,
    private provider: MusicMetadataPort,
    private notifications: NotificationServicePort,
    private saveCover: SaveCover,
  ) {}

  execute(albumId: string): Promise<Album | null> {
    let task = this.running.get(albumId);
    if (!task) {
      task = this.enrich(albumId).finally(() => this.running.delete(albumId));
      this.running.set(albumId, task);
    }
    return task;
  }

  /**
   * The albums of a collection, a few at a time: each service has its own queue in the provider,
   * so they do not flood it
   */
  async executeForCollection(collectionId: string): Promise<void> {
    const pending = await this.albumsRepo.findPendingMetadata(collectionId);
    const worker = async () => {
      for (let albumId = pending.shift(); albumId; albumId = pending.shift()) {
        const id = albumId;
        await this.execute(id).catch((error) =>
          metadataLogger.warn({ error, albumId: id }, 'Failed to complete the album'),
        );
      }
    };
    await Promise.all(Array.from({ length: COLLECTION_CONCURRENCY }, worker));
  }

  private async enrich(albumId: string): Promise<Album | null> {
    const album = await this.albumsRepo.findById(albumId);
    if (!album || album.metadataFetchedAt) return album;

    const query: AlbumQuery = {
      title: album.title,
      artists: album.albumArtists?.map((entry) => entry.artist.name) ?? [],
      year: album.year ?? '',
      trackCount: album.songs?.length ?? 0,
    };
    metadataLogger.info(
      { albumId, title: query.title, artists: query.artists, year: query.year },
      'Searching album information',
    );
    const library = await this.librariesRepo.getById(album.libraryId);
    const language = library?.language?.split('-')[0] || 'en';

    // Deezer answers in a moment and the texts can take long: each one is saved when it arrives
    const factsRequest = this.provider.findAlbumFacts(query);
    const textsRequest = this.provider.findAlbumTexts(query, language);
    // Handled below: it must not count as unhandled while the other one is awaited
    textsRequest.catch(() => undefined);

    // A failed service is asked again the next time
    let complete = true;
    const failed = (error: unknown) => {
      complete = false;
      metadataLogger.warn({ err: error, albumId }, 'Failed to get album information');
      return null;
    };

    const facts = await factsRequest.catch(failed);
    if (facts) {
      complete = (await this.fillAlbum(albumId, facts, null)) && complete;
      await this.notify(albumId);
    }

    // The year waits for the texts: theirs is the right one when they know the album
    let year = '';
    const texts = await textsRequest.then((value) => {
      year = value?.year || facts?.year || '';
      return value;
    }, failed);
    await this.fillAlbum(albumId, null, texts, year);
    await this.fillArtist(album, facts, texts, complete);

    if (complete) {
      await this.albumsRepo.update(albumId, { metadataFetchedAt: new Date().toISOString() });
    }

    metadataLogger.info(
      {
        albumId,
        title: query.title,
        foundInDeezer: !!facts,
        foundInMusicBrainz: !!texts,
        hasDescription: !!texts?.description,
        // False: something failed, and it will be searched again
        complete,
      },
      'Album information searched',
    );
    return this.notify(albumId);
  }

  private async notify(albumId: string): Promise<Album | null> {
    const updated = await this.albumsRepo.findById(albumId);
    if (updated) this.notifications.mutateAlbum(updated);
    return updated;
  }

  /** Returns false when the cover could not be saved */
  private async fillAlbum(
    albumId: string,
    facts: AlbumFacts | null,
    texts: AlbumTexts | null,
    year = '',
  ): Promise<boolean> {
    // Read again: the user may have edited it while the services answered
    const album = await this.albumsRepo.findById(albumId, false);
    if (!album) return true;

    const changes: Partial<Album> = {};
    if (!album.year && year) changes.year = year;
    if (!album.genres?.length && facts?.genres.length) changes.genres = facts.genres;
    if (!album.description && texts?.description) changes.description = texts.description;
    if (Object.keys(changes).length > 0) await this.albumsRepo.update(albumId, changes);

    if (album.coverSrc || !facts?.coverUrl) return true;
    try {
      await this.saveCover(albumId, facts.coverUrl);
      return true;
    } catch (error) {
      metadataLogger.warn({ error, albumId }, 'Failed to save the cover');
      return false;
    }
  }

  private async fillArtist(
    album: Album,
    facts: AlbumFacts | null,
    texts: AlbumTexts | null,
    complete: boolean,
  ): Promise<void> {
    const name = facts?.artistName || texts?.artistName;
    if (!name) return;

    const artist = album.albumArtists?.find((entry) =>
      isSameArtist(name, [entry.artist.name]),
    )?.artist;
    if (!artist || artist.metadataFetchedAt) return;

    const changes: Partial<typeof artist> = {};
    if (!artist.imageSrc && facts?.artistImageUrl) changes.imageSrc = facts.artistImageUrl;
    if (!artist.description && texts?.artistDescription) {
      changes.description = texts.artistDescription;
    }
    if (complete) changes.metadataFetchedAt = new Date().toISOString();
    if (Object.keys(changes).length > 0) await this.artistsRepo.update(artist.id, changes);
  }
}
