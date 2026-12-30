import fsPromises from 'node:fs/promises';
import path from 'node:path';
import type {
  CatalogAlbumDetail,
  CatalogTrack,
  MusicDownloadJob,
  MusicDownloadRequest,
  MusicDownloadState,
} from '@seerial/domain';
import { LibraryTypes } from '@seerial/domain';
import { In, LessThan } from 'typeorm';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { scanQueue } from '@/api/v1/libraries/application/services/ScanQueue';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import {
  librariesRepo,
  notificationService,
  useCases,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  executeFfmpeg,
  executeFfprobe,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import {
  BadRequestException,
  NotFoundException,
} from '@/api/v1/shared/infrastructure/web/exceptions/HTTPExceptions';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import logger from '@/utils/logger';
import { downloadImage } from '@/utils/utils';
import type { CatalogProviderPort } from '../../application/ports/CatalogProviderPort';
import type { LibraryMatcherPort } from '../../application/ports/LibraryMatcherPort';
import type { LyricsProviderPort } from '../../application/ports/LyricsProviderPort';
import { TaskPriority } from '../../application/services/PriorityTaskQueue';
import { CatalogLinkModel } from '../persistence/models/CatalogLinkModel';
import { MusicDownloadJobModel } from '../persistence/models/MusicDownloadJobModel';
import type { ExternalAudioService } from './ExternalAudioService';

const importLogger = logger.child({ category: 'LibraryImport' });

const ACTIVE_STATES: MusicDownloadState[] = ['queued', 'downloading', 'tagging', 'importing'];
const MAX_NAME_LENGTH = 120;
const JOB_HISTORY_DAYS = 14;

/** Valid file/folder name on Windows, macOS and Linux */
export function safeFileName(value: string): string {
  const cleaned = value
    // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are not valid in file names
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, MAX_NAME_LENGTH)
    .trim();
  return cleaned || 'Unknown';
}

function toJob(model: MusicDownloadJobModel): MusicDownloadJob {
  return {
    id: model.id,
    catalogTrackId: model.catalogTrackId,
    catalogAlbumId: model.catalogAlbumId,
    title: model.title,
    artist: model.artist,
    album: model.album,
    coverUrl: model.coverUrl,
    state: model.state as MusicDownloadState,
    error: model.error,
    songId: model.songId,
    createdAt: model.createdAt,
    updatedAt: model.updatedAt,
  };
}

const exists = (filePath: string) =>
  fsPromises.access(filePath).then(
    () => true,
    () => false,
  );

const samePath = (a: string, b: string) =>
  path.normalize(a).toLowerCase() === path.normalize(b).toLowerCase();

/**
 * "Add to library": downloads catalog tracks with yt-dlp, tags them (metadata, cover), saves
 * their lyrics as `.lrc`, writes them into a music library (`Album Artist - Album/NN Title.m4a`)
 * and scans the album folder so they become regular library songs.
 */
export class LibraryImportService {
  private pumping = false;
  private resumed = false;
  /** Album folders waiting to be scanned, by library */
  private readonly pendingFolders = new Map<string, Set<string>>();

  constructor(
    private readonly catalog: CatalogProviderPort,
    private readonly audio: ExternalAudioService,
    private readonly lyrics: LyricsProviderPort,
    private readonly matcher: LibraryMatcherPort,
  ) {}

  async enqueue(
    userId: string,
    request: MusicDownloadRequest,
    addToPlaylistId?: string,
  ): Promise<MusicDownloadJob[]> {
    await this.resume();
    const library = await this.resolveLibrary(request.libraryId);

    let tracks: CatalogTrack[];
    let album: CatalogAlbumDetail | null = null;
    if (request.type === 'album') {
      album = await this.catalog.getAlbum(request.catalogId);
      if (!album) throw new NotFoundException('Album not found in the catalog');
      tracks = album.tracks;
    } else {
      const track = await this.catalog.getTrack(request.catalogId);
      if (!track) throw new NotFoundException('Track not found in the catalog');
      tracks = [track];
    }

    // Already in the library, or already on its way
    const matched = await this.matcher.matchTracks(tracks, null);
    const active = await MusicDownloadJobModel.find({
      where: { catalogTrackId: In(tracks.map((track) => track.id)), state: In(ACTIVE_STATES) },
    });
    const activeIds = new Set(active.map((job) => job.catalogTrackId));

    const jobs = matched
      .filter((track) => !track.libraryMatch && !activeIds.has(track.id))
      .map((track) =>
        MusicDownloadJobModel.create({
          userId,
          catalogTrackId: track.id,
          catalogAlbumId: track.albumId ?? album?.id ?? null,
          libraryId: library.id,
          state: 'queued',
          title: track.title,
          artist: track.artists.map((artist) => artist.name).join(', '),
          album: track.albumTitle ?? album?.title ?? '',
          coverUrl: track.coverUrl ?? album?.coverUrl ?? null,
          error: null,
          filePath: null,
          songId: null,
          addToPlaylistId: addToPlaylistId ?? null,
        }),
      );

    if (jobs.length > 0) await MusicDownloadJobModel.save(jobs);
    void this.pump();
    return [...jobs, ...active].map(toJob);
  }

  async list(userId: string): Promise<MusicDownloadJob[]> {
    await this.resume();
    const since = Date.now() - JOB_HISTORY_DAYS * 24 * 60 * 60 * 1000;
    const jobs = await MusicDownloadJobModel.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 300,
    });
    return jobs
      .filter(
        (job) => job.createdAt > since || ACTIVE_STATES.includes(job.state as MusicDownloadState),
      )
      .map(toJob);
  }

  /** Download states of catalog tracks, to show them in search results and album pages */
  async getStates(catalogTrackIds: string[]): Promise<Map<string, MusicDownloadState>> {
    if (catalogTrackIds.length === 0) return new Map();
    const jobs = await MusicDownloadJobModel.find({
      where: { catalogTrackId: In(catalogTrackIds) },
      order: { createdAt: 'ASC' },
    });
    return new Map(
      jobs.map((job) => [job.catalogTrackId, job.state as MusicDownloadState] as const),
    );
  }

  async cancel(userId: string, jobId: string, isAdmin: boolean): Promise<void> {
    const job = await MusicDownloadJobModel.findOne({ where: { id: jobId } });
    if (!job || (!isAdmin && job.userId !== userId)) throw new NotFoundException();
    if (job.state === 'queued' || job.state === 'failed' || job.state === 'done') {
      await MusicDownloadJobModel.delete({ id: jobId });
    }
  }

  async retry(userId: string, jobId: string, isAdmin: boolean): Promise<void> {
    const job = await MusicDownloadJobModel.findOne({ where: { id: jobId } });
    if (!job || (!isAdmin && job.userId !== userId)) throw new NotFoundException();
    if (job.state !== 'failed') return;
    await this.setState(job, 'queued', null);
    void this.pump();
  }

  /** Jobs interrupted by a restart start again */
  private async resume(): Promise<void> {
    if (this.resumed) return;
    this.resumed = true;
    await MusicDownloadJobModel.update(
      { state: In(['downloading', 'tagging', 'importing']) },
      { state: 'queued', updatedAt: Date.now() },
    );
    await MusicDownloadJobModel.delete({
      state: 'done',
      createdAt: LessThan(Date.now() - JOB_HISTORY_DAYS * 24 * 60 * 60 * 1000),
    });
    void this.pump();
  }

  private async resolveLibrary(libraryId?: string): Promise<LibraryModel> {
    const libraries = await LibraryModel.find({ where: { type: LibraryTypes.MUSIC } });
    const library = libraryId
      ? libraries.find((candidate) => candidate.id === libraryId)
      : libraries.find((candidate) => (candidate.folders ?? []).length > 0);
    if (!library) throw new BadRequestException('There is no music library to add the songs to');
    if (!library.folders?.length) throw new BadRequestException('The music library has no folders');
    return library;
  }

  private async setState(
    job: MusicDownloadJobModel,
    state: MusicDownloadState,
    error: string | null,
  ) {
    job.state = state;
    job.error = error;
    job.updatedAt = Date.now();
    await MusicDownloadJobModel.save(job);
  }

  /** Processes the queued jobs one after another */
  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    try {
      for (;;) {
        const job = await MusicDownloadJobModel.findOne({
          where: { state: 'queued' },
          order: { createdAt: 'ASC' },
        });
        if (!job) break;
        try {
          await this.process(job);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          importLogger.error(
            { jobId: job.id, err: message },
            'Could not add the song to the library',
          );
          await this.setState(job, 'failed', message.slice(0, 500));
        }
      }
    } finally {
      this.pumping = false;
    }
  }

  private async process(job: MusicDownloadJobModel): Promise<void> {
    await this.setState(job, 'downloading', null);

    const track = await this.catalog.getTrack(job.catalogTrackId);
    if (!track) throw new Error('The track is no longer in the catalog');
    const album = track.albumId ? await this.catalog.getAlbum(track.albumId) : null;
    const audioFile = await this.audio.getAudioFile(track, TaskPriority.library);

    await this.setState(job, 'tagging', null);
    const library = await LibraryModel.findOne({ where: { id: job.libraryId } });
    const root = library?.folders?.[0];
    if (!library || !root) throw new Error('The destination library is not available');

    const albumArtist = album?.artist.name || track.artists[0]?.name || 'Unknown';
    const albumTitle = album?.title || track.albumTitle || track.title;
    const folder = path.join(root, safeFileName(`${albumArtist} - ${albumTitle}`));
    await fsPromises.mkdir(folder, { recursive: true });

    const coverPath = path.join(folder, 'cover.jpg');
    const coverUrl = album?.coverUrl ?? track.coverUrl;
    if (coverUrl && !(await exists(coverPath))) {
      await downloadImage(coverUrl, coverPath).catch((error: unknown) =>
        importLogger.warn({ err: error, coverUrl }, 'Could not download the album cover'),
      );
    }

    const albumTracks = album?.tracks ?? [];
    const discCount = Math.max(1, ...albumTracks.map((item) => item.discNumber || 1));
    const number = String(track.trackNumber || 1).padStart(2, '0');
    const prefix = discCount > 1 ? `${track.discNumber || 1}-${number}` : number;
    const baseName = safeFileName(`${prefix} ${track.title}`);
    const destination = path.join(folder, `${baseName}.m4a`);

    if (!(await exists(destination))) {
      await this.writeTaggedFile(
        audioFile,
        destination,
        {
          title: track.title,
          artist: track.artists.map((artist) => artist.name).join(', '),
          album_artist: albumArtist,
          album: albumTitle,
          track:
            albumTracks.length > 0
              ? `${track.trackNumber}/${albumTracks.length}`
              : String(track.trackNumber || 1),
          disc: `${track.discNumber || 1}/${discCount}`,
          date: (track.releaseDate ?? album?.releaseDate ?? '').slice(0, 4),
          genre: album?.genres.join(', ') ?? '',
        },
        (await exists(coverPath)) ? coverPath : null,
      );
    }

    const lyricsPath = path.join(folder, `${baseName}.lrc`);
    if (!(await exists(lyricsPath))) {
      const lyrics = await this.lyrics.find({
        title: track.title,
        artist: track.artists[0]?.name ?? albumArtist,
        album: albumTitle,
        duration: track.duration,
      });
      const content = lyrics?.synced ?? lyrics?.plain;
      if (content) await fsPromises.writeFile(lyricsPath, content, 'utf8');
    }

    job.filePath = destination;
    await this.setState(job, 'importing', null);
    this.scheduleImport(library, folder);
  }

  private async writeTaggedFile(
    input: string,
    output: string,
    metadata: Record<string, string>,
    coverPath: string | null,
  ): Promise<void> {
    const probe = await executeFfprobe(input).catch(() => null);
    const codec = String(
      probe?.streams.find((stream) => stream.codec_type === 'audio')?.codec_name ?? '',
    );
    // AAC (YouTube format 140) is copied as it is; anything else becomes AAC so every client plays it
    const audioArgs = codec === 'aac' ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '256k'];
    const metadataArgs = Object.entries(metadata)
      .filter(([, value]) => !!value)
      .flatMap(([key, value]) => ['-metadata', `${key}=${value}`]);
    const temporary = `${output}.part.m4a`;

    const run = (withCover: boolean) =>
      executeFfmpeg([
        '-y',
        '-i',
        input,
        ...(withCover && coverPath ? ['-i', coverPath] : []),
        '-map',
        '0:a:0',
        ...(withCover && coverPath
          ? ['-map', '1:v:0', '-c:v', 'mjpeg', '-disposition:v:0', 'attached_pic']
          : []),
        ...audioArgs,
        ...metadataArgs,
        '-f',
        'mp4',
        '-movflags',
        '+faststart',
        temporary,
      ]);

    try {
      try {
        await run(true);
      } catch (error) {
        // Some covers cannot be embedded: the cover.jpg of the folder is still used
        if (!coverPath) throw error;
        await run(false);
      }
      await fsPromises.rename(temporary, output);
    } finally {
      await fsPromises.rm(temporary, { force: true }).catch(() => {});
    }
  }

  /** Scans the new album folders through the scan queue (never in parallel with a library scan) */
  private scheduleImport(library: LibraryModel, folder: string): void {
    const folders = this.pendingFolders.get(library.id) ?? new Set<string>();
    folders.add(folder);
    this.pendingFolders.set(library.id, folders);

    if (!this.enqueueImport(library)) {
      // A previous import is running: it picks up the new folder before finishing
      importLogger.info({ libraryId: library.id }, 'Import already scheduled');
    }
  }

  private enqueueImport(library: LibraryModel): boolean {
    return scanQueue.enqueue(
      `catalog-import:${library.id}`,
      { libraryId: library.id, libraryName: library.name },
      () => this.runImport(library),
    );
  }

  private async runImport(library: LibraryModel): Promise<void> {
    const folders = this.pendingFolders.get(library.id) ?? new Set<string>();
    const domainLibrary = await librariesRepo.getById(library.id);
    try {
      while (domainLibrary && folders.size > 0) {
        const [folder] = folders;
        folders.delete(folder);
        try {
          await useCases.scanMusic().execute(domainLibrary, folder);
        } catch (error) {
          importLogger.error({ err: error, folder }, 'Could not scan the imported album');
        }
      }
    } finally {
      this.matcher.invalidate();
      await this.finishImportedJobs(library.id);
      notificationService.mutateLibrary(library.id);
      // Folders added while the last scan was finishing
      if ((this.pendingFolders.get(library.id)?.size ?? 0) > 0) {
        setTimeout(() => this.enqueueImport(library), 500);
      }
    }
  }

  private async finishImportedJobs(libraryId: string): Promise<void> {
    const jobs = await MusicDownloadJobModel.find({ where: { libraryId, state: 'importing' } });
    for (const job of jobs) {
      if (!job.filePath) continue;
      const folder = path.dirname(job.filePath);
      const album =
        (await AlbumModel.findOne({ where: { folder } })) ??
        (await AlbumModel.findOne({ where: { folder: folder.replace(/\\/g, '/') } }));
      const songs = album ? await SongModel.find({ where: { albumId: album.id } }) : [];
      const song = songs.find((candidate) => samePath(candidate.fileSrc, job.filePath ?? ''));

      if (!song) {
        // The scan of another folder may not have reached it yet
        if (Date.now() - job.updatedAt > 10 * 60 * 1000) {
          await this.setState(
            job,
            'failed',
            'The song was written but the library scan did not find it',
          );
        }
        continue;
      }

      await CatalogLinkModel.save({
        catalogTrackId: job.catalogTrackId,
        songId: song.id,
        catalogAlbumId: job.catalogAlbumId,
        albumId: album?.id ?? null,
      });
      job.songId = song.id;
      await this.setState(job, 'done', null);

      if (job.addToPlaylistId) {
        await useCases
          .addSongToPlayList()
          .execute(job.addToPlaylistId, song.id)
          .catch((error: unknown) =>
            importLogger.warn(
              { err: error, jobId: job.id },
              'Could not add the song to the playlist',
            ),
          );
      }
    }
  }
}
