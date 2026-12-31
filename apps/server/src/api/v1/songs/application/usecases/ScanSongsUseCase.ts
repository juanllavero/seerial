import path from 'node:path';
import { AlbumFileSyncService } from '@/api/v1/albums/application/services/AlbumFileSyncService';
import type { AlbumsRepositoryPort } from '@/api/v1/albums/application/ports/AlbumsRepositoryPort';
import type { LocalizeAlbumNamesUseCase } from '@/api/v1/albums/application/usecases/LocalizeAlbumNamesUseCase';
import type { Album } from '@/api/v1/albums/domain/Album';
import type { ArtistsRepositoryPort } from '@/api/v1/artists/application/ports/ArtistsRepositoryPort';
import type { CollectionsRepositoryPort } from '@/api/v1/collections/application/ports/CollectionsRepositoryPort';
import type { Collection } from '@/api/v1/collections/domain/Collection';
import type { LibrariesRepositoryPort } from '@/api/v1/libraries/application/ports/LibrariesRepositoryPort';
import type { Library } from '@/api/v1/libraries/domain/Library';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import type { NotificationServicePort } from '@/api/v1/shared/application/ports/NotificationServicePort';
import { getAudioInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo';
import { syncContentImages } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { WriteQueue } from '@/api/v1/shared/infrastructure/services/WriteQueue';
import type { SongsRepositoryPort } from '@/api/v1/songs/application/ports/SongsRepositoryPort';
import logger from '@/utils/logger';
import { isSongVariantFile } from '@/utils/songVariants';
import { isMatroskaAudio, yearFromTagDate } from '@/utils/tagYear';
import { getFileName } from '@/utils/utils';
import { type SongCompanions, SongFileSyncService } from '../services/SongFileSyncService';

const musicLogger = logger.child({ category: 'Music Scan' });

interface AlbumFolder {
  path: string;
  musicFiles: string[];
}

export class ScanMusicUseCase {
  private readonly writeQueue = new WriteQueue();
  /** Albums seen by the scan, whose names may be in Japanese, Korean or Chinese */
  private readonly scannedAlbumIds = new Set<string>();
  private readonly songFileSync: SongFileSyncService;
  private readonly albumFileSync: AlbumFileSyncService;

  constructor(
    private readonly fileSystemService: FileSystemServicePort,
    private readonly librariesRepo: LibrariesRepositoryPort,
    private readonly albumsRepo: AlbumsRepositoryPort,
    private readonly songsRepo: SongsRepositoryPort,
    private readonly artistsRepo: ArtistsRepositoryPort,
    private readonly collectionsRepo: CollectionsRepositoryPort,
    private readonly notificationService: NotificationServicePort,
    private readonly localizeNames?: LocalizeAlbumNamesUseCase,
  ) {
    this.songFileSync = new SongFileSyncService(fileSystemService, songsRepo);
    this.albumFileSync = new AlbumFileSyncService(albumsRepo, artistsRepo);
  }

  /**
   * Main entry point.
   */
  async execute(library: Library, root: string): Promise<void> {
    musicLogger.info({ libraryId: library.id, root }, 'Starting music scan');

    if (!(await this.fileSystemService.isFolder(root))) {
      musicLogger.warn({ root }, 'Root is not a folder');
      return;
    }

    // Analyze folder structure
    const structure = await this.analyzeFolderStructure(root);

    if (structure.type === 'collection') {
      await this.processCollection(library, root, structure.albumFolders);
    } else {
      await this.processAlbum(library, root, structure.albumFolders[0], null);
    }

    // After answering: it asks catalogs on the internet, which takes a while
    void this.localizeScannedAlbums(library.id);
  }

  /** Gives the albums with names in Asian scripts their international names (once per album) */
  private async localizeScannedAlbums(libraryId: string): Promise<void> {
    if (!this.localizeNames) return;

    let changed = false;
    for (const albumId of this.scannedAlbumIds) {
      try {
        changed = (await this.localizeNames.execute(albumId)) || changed;
      } catch (error) {
        // Asked again in the next scan
        musicLogger.warn({ error, albumId }, 'Failed to look up the international names');
      }
    }
    this.scannedAlbumIds.clear();
    if (changed) this.notificationService.mutateLibrary(libraryId);
  }

  /**
   * Checks if folder name indicates a disc folder
   */
  private isDiscFolder(folderName: string): boolean {
    const normalized = folderName.toLowerCase().trim();
    const patterns = [
      /^disc?\s*\d+$/i, // Disc 1, Disk 2, disc 01
      /^disco\s*\d+$/i, // Disco 1, Disco 01
      /^cd\s*\d+$/i, // CD 1, CD01
      /^\d+$/, // 1, 01, 001
    ];
    return patterns.some((p) => p.test(normalized));
  }

  /**
   * Checks if folder name indicates an extras folder
   */
  private isExtrasFolder(folderPath: string): boolean {
    return (
      path.basename(folderPath).toLowerCase() === 'extras' ||
      path.basename(folderPath).toLowerCase() === 'extra'
    );
  }

  /**
   * Analyzes if root is a collection or single album
   */
  private async analyzeFolderStructure(root: string): Promise<{
    type: 'collection' | 'album';
    albumFolders: AlbumFolder[];
  }> {
    const contents = await this.fileSystemService.getFilesInFolder(root);

    // Get direct music files
    const directMusicFiles: string[] = [];
    const subFolders: { name: string; path: string }[] = [];

    for (const item of contents) {
      const itemPath = path.join(root, item.name);
      if ((await this.fileSystemService.isFolder(itemPath)) && !this.isExtrasFolder(itemPath)) {
        subFolders.push({ name: item.name, path: itemPath });
      } else if (this.fileSystemService.isAudioFile(itemPath) && !isSongVariantFile(itemPath)) {
        directMusicFiles.push(itemPath);
      }
    }

    // Has direct music files = album
    if (directMusicFiles.length > 0) {
      return {
        type: 'album',
        albumFolders: [{ path: root, musicFiles: directMusicFiles }],
      };
    }

    // Check subfolders
    const discFolders: string[] = [];
    const albumFolders: AlbumFolder[] = [];

    for (const folder of subFolders) {
      if (this.isDiscFolder(folder.name)) {
        discFolders.push(folder.path);
      } else {
        const files = await this.fileSystemService.getValidMusicFiles(folder.path);
        if (files.length > 0) {
          albumFolders.push({ path: folder.path, musicFiles: files });
        }
      }
    }

    // Has disc folders = album
    if (discFolders.length > 0) {
      const allMusicFiles = await this.fileSystemService.getValidMusicFiles(root);
      return {
        type: 'album',
        albumFolders: [{ path: root, musicFiles: allMusicFiles }],
      };
    }

    // Has album folders = collection
    if (albumFolders.length > 0) {
      return {
        type: 'collection',
        albumFolders,
      };
    }

    // Empty or no music
    return {
      type: 'album',
      albumFolders: [],
    };
  }

  /**
   * Processes a collection of albums
   */
  private async processCollection(
    library: Library,
    root: string,
    albumFolders: AlbumFolder[],
  ): Promise<void> {
    const collection = await this.writeQueue.enqueue(async () => {
      return await this.getOrCreateCollection(library, root);
    });

    if (!collection) {
      musicLogger.error({ root }, 'Failed to create collection');
      return;
    }

    this.notificationService.broadcast(
      JSON.stringify({
        header: 'MUSIC_SCAN_PROGRESS',
        body: {
          collectionId: collection.id,
          status: 'started',
          processed: 0,
          total: albumFolders.length,
        },
      }),
    );

    let processed = 0;
    for (const albumFolder of albumFolders) {
      await this.processAlbum(library, root, albumFolder, collection);
      processed++;

      if (processed % 5 === 0 || processed === albumFolders.length) {
        this.notificationService.broadcast(
          JSON.stringify({
            header: 'MUSIC_SCAN_PROGRESS',
            body: {
              collectionId: collection.id,
              status: 'processing',
              processed,
              total: albumFolders.length,
            },
          }),
        );
      }
    }

    this.notificationService.mutateLibrary(library.id);
    this.notificationService.broadcast(
      JSON.stringify({
        header: 'MUSIC_SCAN_PROGRESS',
        body: {
          collectionId: collection.id,
          status: 'completed',
          processed,
          total: albumFolders.length,
        },
      }),
    );
  }

  private async processAlbum(
    library: Library,
    _rootFolder: string,
    albumFolder: AlbumFolder,
    collection: Collection | null,
  ): Promise<void> {
    await this.writeQueue.enqueue(async () => {
      const companions = await this.songFileSync.findCompanions(albumFolder.musicFiles);

      // Check if album for this folder was already scanned
      const existingAlbum = await this.albumsRepo.findByFolder(albumFolder.path);
      if (existingAlbum) {
        this.scannedAlbumIds.add(existingAlbum.id);
        await syncContentImages('album', existingAlbum.id);
        await this.fillMissingYear(existingAlbum, albumFolder);
        musicLogger.debug({ path: albumFolder.path }, 'Album already scanned, syncing its songs');
        // Not when the user has moved it to another collection
        const current = (existingAlbum as Album & { collectionId?: string | null }).collectionId;
        if (collection && (!current || current === collection.id)) {
          await this.addAlbumToCollection(collection, existingAlbum.id);
        }

        // Asked before the songs are synced, which saves the new time of their files
        const fileChanged = await this.hasChangedFiles(albumFolder.musicFiles);

        // Adds new songs and refreshes the data of the ones whose file changed
        for (const musicFile of albumFolder.musicFiles) {
          await this.processSong(library, musicFile, existingAlbum, companions.get(musicFile));
        }
        await this.syncAlbumFiles(existingAlbum.id, albumFolder, fileChanged);
        return;
      }

      const sampleMetadata = await this.getSampleMetadata(albumFolder);
      if (!sampleMetadata) return;

      const album = await this.createAlbumFromMetadata(library, albumFolder, sampleMetadata);

      if (!album) {
        musicLogger.error({ path: albumFolder.path }, 'Failed to create album');
        return;
      }

      this.scannedAlbumIds.add(album.id);
      await this.addAlbumToCollection(collection, album.id);

      this.notificationService.mutateLibrary(library.id);

      // Process all songs in album using file metadata
      for (const musicFile of albumFolder.musicFiles) {
        await this.processSong(library, musicFile, album, companions.get(musicFile));
      }
      // A new album without any image takes the one of its songs
      await this.syncAlbumFiles(album.id, albumFolder, !album.coverSrc);
    });
  }

  private async hasChangedFiles(musicFiles: string[]): Promise<boolean> {
    for (const musicFile of musicFiles) {
      const song = await this.songsRepo.findByPath(musicFile);
      if (!song?.fileModifiedAt) continue;

      const stats = await this.fileSystemService.getFileStats(musicFile);
      if (stats && Math.floor(stats.mtimeMs) !== song.fileModifiedAt) return true;
    }
    return false;
  }

  private async syncAlbumFiles(
    albumId: string,
    albumFolder: AlbumFolder,
    fileChanged: boolean,
  ): Promise<void> {
    try {
      await this.albumFileSync.sync(albumId, albumFolder.musicFiles, { fileChanged });
    } catch (error) {
      musicLogger.warn({ error, albumId }, 'Failed to update the album from its files');
    }
  }

  /** Albums created when the date tag of their files was not read. A year already set stays */
  private async fillMissingYear(album: Album, albumFolder: AlbumFolder): Promise<void> {
    const sampleFile = albumFolder.musicFiles[0];
    if (album.year || !album.id || !sampleFile || !isMatroskaAudio(sampleFile)) return;

    const year = yearFromTagDate((await getAudioInfo(sampleFile))?.date);
    if (year) await this.albumsRepo.update(album.id, { year });
  }

  private async getSampleMetadata(
    albumFolder: AlbumFolder,
  ): Promise<NonNullable<Awaited<ReturnType<typeof getAudioInfo>>> | null> {
    const sampleFile = albumFolder.musicFiles[0];
    const sampleMetadata = await getAudioInfo(sampleFile);

    if (!sampleMetadata) {
      musicLogger.warn({ path: albumFolder.path }, 'No metadata in sample file');
      return null;
    }

    return sampleMetadata;
  }

  private async createAlbumFromMetadata(
    library: Library,
    albumFolder: AlbumFolder,
    sampleMetadata: NonNullable<Awaited<ReturnType<typeof getAudioInfo>>>,
  ): Promise<Album | null> {
    const albumTitle = sampleMetadata.album || getFileName(albumFolder.path);

    musicLogger.info({ path: albumFolder.path }, 'Creating album from local metadata');

    const album = await this.albumsRepo.create({
      title: albumTitle,
      year: yearFromTagDate(sampleMetadata.date),
      libraryId: library.id,
      folder: albumFolder.path,
      genres: sampleMetadata.genres || [],
      coverSrc: '',
    });

    if (!album) return null;

    const localCover = await this.findLocalCover(albumFolder.path);
    if (localCover) {
      album.coverSrc = localCover;
      await this.albumsRepo.update(album.id, { coverSrc: localCover });
    }
    await syncContentImages('album', album.id);

    for (const artist of sampleMetadata.artists || []) {
      await this.processArtist(artist, album.id);
    }

    return album;
  }

  private async addAlbumToCollection(
    collection: Collection | null,
    albumId: string,
  ): Promise<void> {
    if (!collection) return;

    await this.collectionsRepo
      .addAlbum(collection.id, albumId)
      .catch((error) => musicLogger.error({ error }, 'Failed to add album to collection'));
  }

  /**
   * Creates the song or refreshes its Atmos/stem data from its files
   */
  private async processSong(
    library: Library,
    musicFile: string,
    album: Album,
    companions?: SongCompanions,
  ): Promise<void> {
    try {
      const song = await this.songFileSync.sync(musicFile, companions, (metadata) => ({
        title: metadata.title || getFileName(musicFile),
        albumId: album.id,
        trackNumber: metadata.trackNumber || 0,
        discNumber: metadata.discNumber || 1,
        composers: metadata.composers || [],
        artists: metadata.artists || [],
        duration: metadata.duration ? metadata.duration * 60 : 0,
        codec: metadata.codec || '',
      }));

      if (!song) {
        musicLogger.error({ musicFile }, 'Failed to create song');
        return;
      }

      // Update library cache
      if (song.id && library.analyzedFiles[musicFile] !== song.id) {
        library.analyzedFiles = {
          ...library.analyzedFiles,
          [musicFile]: song.id,
        };

        await this.librariesRepo.addAnalyzedFile(library.id, musicFile, song.id);
      }

      musicLogger.debug({ musicFile, songId: song.id }, 'Song processed');
    } catch (error) {
      musicLogger.error({ error, musicFile }, 'Error processing song');
    }
  }

  /**
   * Gets or creates collection
   */
  private async getOrCreateCollection(library: Library, root: string): Promise<Collection | null> {
    const title = getFileName(root);

    const existing = await this.collectionsRepo.getByName(title);
    if (existing) {
      await this.collectionsRepo.addLibrary(library.id, existing.id);
      return existing;
    }

    const collection = await this.collectionsRepo.add({ title });
    if (collection) {
      await this.collectionsRepo.addLibrary(library.id, collection.id);
    }
    return collection;
  }

  /**
   * Processes artist (creates if needed and links to album)
   */
  private async processArtist(artistName: string, albumId: string): Promise<void> {
    try {
      let artist = await this.artistsRepo.getByName(artistName);
      if (!artist) {
        artist = await this.artistsRepo.add({ name: artistName });
      }
      if (artist?.id) {
        await this.albumsRepo.addArtistToAlbum(artist.id, albumId);
      }
    } catch (error) {
      musicLogger.error({ error, artistName }, 'Failed to process artist');
    }
  }

  /**
   * Finds local cover in folder hierarchy
   */
  private async findLocalCover(albumPath: string): Promise<string | null> {
    let imageSrc = await this.fileSystemService.findImageInFolder(albumPath);

    if (!imageSrc) {
      const parentFolder = path.resolve(albumPath, '..');
      imageSrc = await this.fileSystemService.findImageInFolder(parentFolder);
    }

    return imageSrc;
  }
}
