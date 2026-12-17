import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import type { LibrariesRepositoryPort } from '@/api/v1/libraries/application/ports/LibrariesRepositoryPort';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { getAudioInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo';
import { isThemeVideoFile } from '@/api/v1/shared/infrastructure/services/artwork/themeFileNames';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import logger from '@/utils/logger';
import { isSongVariantFile } from '@/utils/songVariants';
import type { Library } from '../../domain/Library';
import { type FileCandidate, type MatchScope, matchReplacements } from './replacementMatching';

const reconcileLogger = logger.child({ category: 'File Replacements' });

const comparable = (value: string) => path.resolve(value);

/**
 * Looks for files of a library that were renamed or replaced by another one since the last scan,
 * and points what was stored for them to the new file. It runs before the cleanup of the scan,
 * which would otherwise delete them as missing and create them again as new, losing their id:
 * the position in playlists, the watch progress and the edits of the user.
 */
export class ReplacementReconciler {
  constructor(
    private readonly files: FileSystemServicePort,
    private readonly librariesRepo: LibrariesRepositoryPort,
  ) {}

  /** Changes `library` as well as the database: the scan saves it again when it ends */
  async execute(library: Library, roots: string[]): Promise<number> {
    const analyzed = { ...(library.analyzedFiles ?? {}) };
    const byFolder = new Map<string, string[]>();

    for (const file of Object.keys(analyzed)) {
      if (!roots.some((root) => file.startsWith(root))) continue;
      if (!(await this.isMissing(file))) continue;
      // With its separator, as it is written: the scanners don't all join paths the same way, and
      // the new path has to be the one they will look for
      const folder = file.slice(0, file.length - path.basename(file).length);
      byFolder.set(folder, [...(byFolder.get(folder) ?? []), file]);
    }
    if (byFolder.size === 0) return 0;

    const known = new Set(Object.keys(analyzed).map(comparable));
    let count = 0;

    for (const [folder, missing] of byFolder) {
      const added = await this.newFilesIn(library, folder, known);
      if (added.length === 0) continue;

      try {
        count +=
          library.type === 'Music'
            ? await this.reconcileSongs(library, missing, added)
            : await this.reconcileVideos(library, roots, folder, missing, added);
      } catch (error) {
        // The rest of the folders and the scan itself go on
        reconcileLogger.error({ error, folder }, 'Failed to look for replaced files');
      }
    }

    return count;
  }

  private async isMissing(file: string): Promise<boolean> {
    if (!(await this.files.isFile(file))) return true;
    try {
      // On Windows a file renamed only in its case still exists under the old name
      const normalize = (value: string) => value.replace(/[/\\]/g, '/');
      return normalize(await realpath(file)) !== normalize(file);
    } catch {
      return true;
    }
  }

  private async newFilesIn(library: Library, folder: string, known: Set<string>) {
    const isMedia = (file: string) =>
      library.type === 'Music'
        ? this.files.isAudioFile(file) && !isSongVariantFile(file)
        : this.files.isVideoFile(file) && !isThemeVideoFile(file);

    const added: FileCandidate[] = [];
    for (const entry of await this.files.getFilesInFolder(folder)) {
      if (!entry.isFile()) continue;
      const file = `${folder}${entry.name}`;
      if (!isMedia(file) || known.has(comparable(file))) continue;

      const stats = await stat(file).catch(() => null);
      if (stats) added.push({ path: file, size: stats.size, modifiedAt: Math.floor(stats.mtimeMs) });
    }
    return added;
  }

  private async reconcileSongs(
    library: Library,
    missing: string[],
    added: FileCandidate[],
  ): Promise<number> {
    const stored: Record<'album' | 'playlist', FileCandidate[]> = { album: [], playlist: [] };
    for (const file of missing) {
      const song = await SongModel.findOne({ where: { fileSrc: file } });
      if (!song) continue;
      stored[song.albumId ? 'album' : 'playlist'].push({
        path: file,
        size: song.fileSize,
        modifiedAt: song.fileModifiedAt,
        title: song.originalTitle || song.title,
        trackNumber: song.trackNumber,
        discNumber: song.discNumber,
      });
    }

    for (const candidate of added) {
      const info = await getAudioInfo(candidate.path);
      if (!info) continue;
      candidate.title = info.title;
      candidate.trackNumber = info.trackNumber;
      candidate.discNumber = info.discNumber;
    }

    // Songs of an album and of a playlist are not in the same folder
    const scope: MatchScope = stored.album.length > 0 ? 'album' : 'playlist';
    const pairs = matchReplacements(scope, stored[scope], added);

    for (const { from, to } of pairs) {
      const before = stored[scope].find((file) => file.path === from);
      const after = added.find((file) => file.path === to);
      await SongModel.update(
        { fileSrc: from },
        // A time no file has: the scan reads the new file and takes its data
        isSameFile(before, after) ? { fileSrc: to } : { fileSrc: to, fileModifiedAt: -1 },
      );
      await this.moveAnalyzedFile(library, from, to);
    }
    return pairs.length;
  }

  private async reconcileVideos(
    library: Library,
    roots: string[],
    folder: string,
    missing: string[],
    added: FileCandidate[],
  ): Promise<number> {
    const stored: FileCandidate[] = [];
    for (const file of missing) {
      const video = await VideoModel.findOne({ where: { fileSrc: file } });
      if (video) stored.push({ path: file, size: video.fileSize, modifiedAt: video.fileModifiedAt });
    }

    const isRoot = roots.some((root) => comparable(root) === comparable(folder));
    const scope: MatchScope =
      library.type === 'Shows' ? 'episode' : isRoot ? 'loose-movie' : 'movie';
    const pairs = matchReplacements(scope, stored, added);

    for (const { from, to } of pairs) {
      const before = stored.find((file) => file.path === from);
      const after = added.find((file) => file.path === to);
      await VideoModel.update(
        { fileSrc: from },
        isSameFile(before, after) ? { fileSrc: to } : { fileSrc: to, fileModifiedAt: -1 },
      );
      await this.moveAnalyzedFile(library, from, to);
      if (scope === 'loose-movie') await this.moveLooseMovie(library, from, to);
    }
    return pairs.length;
  }

  private async moveAnalyzedFile(library: Library, from: string, to: string): Promise<void> {
    const id = library.analyzedFiles[from];
    if (!id) return;

    await this.librariesRepo.addAnalyzedFile(library.id, to, id);
    await this.librariesRepo.removeAnalyzedFile(library.id, from);
    const analyzedFiles = { ...library.analyzedFiles, [to]: id };
    delete analyzedFiles[from];
    library.analyzedFiles = analyzedFiles;

    reconcileLogger.info({ from, to, id }, 'File renamed or replaced');
  }

  /** A movie loose in the root of the library is registered with the path of its file */
  private async moveLooseMovie(library: Library, from: string, to: string): Promise<void> {
    const key = Object.keys(library.analyzedFolders).find(
      (folder) => comparable(folder) === comparable(from),
    );
    const id = key ? library.analyzedFolders[key] : undefined;
    if (!key || !id) return;

    await MovieModel.update(id, { folder: to });
    await this.librariesRepo.addAnalyzedFolder(library.id, to, id);
    await this.librariesRepo.removeAnalyzedFolder(library.id, key);
    const analyzedFolders = { ...library.analyzedFolders, [to]: id };
    delete analyzedFolders[key];
    library.analyzedFolders = analyzedFolders;
  }
}

const isSameFile = (before?: FileCandidate, after?: FileCandidate) =>
  !!before?.size &&
  before.size === after?.size &&
  Math.floor(before.modifiedAt ?? -1) === after?.modifiedAt;
