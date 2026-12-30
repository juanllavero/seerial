import { realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { In } from 'typeorm';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { CollectionsRepositoryImpl } from '@/api/v1/collections/infrastructure/persistence/repositories/CollectionsRepositoryImpl';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { PlayListModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import type { FileSystemServicePort } from '@/api/v1/shared/application/ports/FileSystemServicePort';
import { syncContentImages } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { isThemeVideoFile } from '@/api/v1/shared/infrastructure/services/artwork/themeFileNames';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';
import logger from '@/utils/logger';
import { isSongVariantFile } from '@/utils/songVariants';
import type { Library } from '../../domain/Library';
import { type PathChanges, rewriteStoredPaths, slashes } from './storedPaths';

const relocationLogger = logger.child({ category: 'Moved content' });

type Files = Pick<
  FileSystemServicePort,
  'getFilesInFolder' | 'isFile' | 'isFolder' | 'isVideoFile' | 'isAudioFile'
>;

interface Fingerprint {
  size?: number | null;
  modifiedAt?: number | null;
}

const comparable = (value: string) => slashes(value).replace(/\/+$/, '').toLowerCase();
const isInside = (child: string, parent: string) =>
  comparable(child).startsWith(`${comparable(parent)}/`);

/** Gone, or renamed only in its case, which Windows still finds under the old name */
async function isMissing(files: Files, target: string): Promise<boolean> {
  if (!(await files.isFile(target)) && !(await files.isFolder(target))) return true;
  try {
    return slashes(await realpath(target)) !== slashes(target);
  } catch {
    return false;
  }
}

/** Paths saved with mixed separators by previous versions, as the scans write them now */
function normalizedSeparators(paths: string[]): Map<string, string> {
  return new Map(
    paths.filter((value) => path.normalize(value) !== value).map((v) => [v, path.normalize(v)]),
  );
}

async function contentFolders(library: Library): Promise<string[]> {
  if (library.type !== 'Music') return Object.keys(library.analyzedFolders);

  const where = { where: { libraryId: library.id } };
  const [albums, playlists] = await Promise.all([
    AlbumModel.find(where),
    PlayListModel.find(where),
  ]);
  return [...albums, ...playlists].flatMap((item) => (item.folder ? [item.folder] : []));
}

async function mediaFiles(files: Files, library: Library, folder: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await files.getFilesInFolder(folder)) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.toLowerCase() !== 'media') {
        found.push(...(await mediaFiles(files, library, full)));
      }
    } else if (
      library.type === 'Music'
        ? files.isAudioFile(full) && !isSongVariantFile(full)
        : files.isVideoFile(full) && !isThemeVideoFile(full)
    ) {
      found.push(full);
    }
  }
  return found;
}

async function fingerprints(library: Library, missing: string[]) {
  const result = new Map<string, Fingerprint>();
  for (let i = 0; i < missing.length; i += 500) {
    const where = { fileSrc: In(missing.slice(i, i + 500)) };
    const rows =
      library.type === 'Music' ? await SongModel.findBy(where) : await VideoModel.findBy(where);
    for (const row of rows) {
      result.set(row.fileSrc, { size: row.fileSize, modifiedAt: row.fileModifiedAt });
    }
  }
  return result;
}

/** How many names at the end of two paths are the same */
function commonTail(a: string, b: string): number {
  const left = comparable(a).split('/').reverse();
  const right = comparable(b).split('/').reverse();
  const different = left.findIndex((part, index) => part !== right[index]);
  return different === -1 ? left.length : different;
}

/**
 * Where each missing file is now, among the files that are new in the library. Moving a file keeps
 * its size and date; without them (old data) the names of the file and its folder are compared.
 */
async function matchFiles(stored: Map<string, Fingerprint>, missing: string[], added: string[]) {
  const bySize = new Map<string, string[]>();
  const byName = new Map<string, string[]>();
  const push = (map: Map<string, string[]>, key: string, file: string) =>
    map.set(key, [...(map.get(key) ?? []), file]);

  for (const file of added) {
    const stats = await stat(file).catch(() => null);
    if (!stats) continue;
    push(bySize, `${stats.size}:${Math.floor(stats.mtimeMs)}`, file);
    push(byName, path.basename(file).toLowerCase(), file);
  }

  const matches = new Map<string, string>();
  const used = new Set<string>();
  for (const file of missing) {
    const { size, modifiedAt } = stored.get(file) ?? {};
    const pool =
      size && modifiedAt && modifiedAt > 0
        ? (bySize.get(`${size}:${Math.floor(modifiedAt)}`) ?? [])
        : (byName.get(path.basename(file).toLowerCase()) ?? []).filter(
            (candidate) => commonTail(file, candidate) > 1,
          );
    const ranked = pool
      .filter((candidate) => !used.has(candidate))
      .map((candidate) => ({ candidate, tail: commonTail(file, candidate) }))
      .sort((a, b) => b.tail - a.tail);
    // Two equally good places (copies): not a guess to take
    if (ranked.length === 0 || ranked[0].tail === ranked[1]?.tail) continue;

    matches.set(file, ranked[0].candidate);
    used.add(ranked[0].candidate);
  }
  return matches;
}

async function planMoves(files: Files, library: Library, roots: string[]) {
  const configured = library.folders;
  const isRoot = (folder: string) =>
    configured.some((root) => comparable(root) === comparable(folder)) ||
    path.dirname(folder) === folder;
  // A disconnected drive still in the library says nothing about its content
  const canBeChecked = (target: string) =>
    roots.some((root) => isInside(target, root)) ||
    !configured.some((root) => isInside(target, root));
  const missingOf = async (paths: string[]) => {
    const result: string[] = [];
    for (const target of paths) {
      if (canBeChecked(target) && (await isMissing(files, target))) result.push(target);
    }
    return result;
  };

  const plan: PathChanges = { files: new Map(), folders: new Map() };
  const moved: { from: string; to: string }[] = [];

  const analyzed = Object.keys(library.analyzedFiles);
  const gone = await missingOf(analyzed);
  // Entries without a video or song behind them are left for the cleanup of the scan to remove
  const stored = await fingerprints(library, gone);
  const missing = gone.filter((file) => stored.has(file));
  if (missing.length === 0) return { plan, moved };

  const known = new Set(analyzed.map(slashes));
  const added: string[] = [];
  for (const root of roots) {
    added.push(...(await mediaFiles(files, library, root)).filter((f) => !known.has(slashes(f))));
  }
  plan.files = await matchFiles(stored, missing, added);

  const folders = await contentFolders(library);
  const taken = new Set(folders.map(comparable));

  for (const folder of await missingOf(folders)) {
    // A movie that is a file on its own
    const loose = plan.files.get(folder);
    if (loose) {
      const parent = path.dirname(loose);
      const to = isRoot(parent) ? loose : parent;
      plan.folders.set(folder, to);
      moved.push({ from: folder, to });
      continue;
    }

    const inside = [...plan.files].filter(([from]) => isInside(from, folder));
    const places = new Set(
      inside.map(([from, to]) => {
        const depth = slashes(from).length - slashes(folder).length;
        const levels = slashes(from).slice(-depth).split('/').length - 1;
        return path.resolve(to, ...Array<string>(levels).fill('..'));
      }),
    );
    if (places.size !== 1) continue;

    let [to] = places;
    if (isRoot(to)) {
      // A movie taken out of its folder
      if (library.type !== 'Movies' || inside.length !== 1) continue;
      to = inside[0][1];
    }
    if (taken.has(comparable(to))) continue;

    plan.folders.set(folder, to);
    moved.push({ from: folder, to });
  }

  // The files of a moved folder that changed, or that are not analyzed (nothing to match them by)
  for (const file of missing) {
    if (plan.files.has(file)) continue;
    const folder = moved.find(({ from }) => isInside(file, from));
    if (!folder) continue;
    const target = path.normalize(
      `${folder.to}${slashes(file).slice(slashes(folder.from).length)}`,
    );
    if (await files.isFile(target)) plan.files.set(file, target);
  }

  // The folder of a collection that was moved as a whole, with its images
  for (const { from, to } of moved) {
    const [before, after] = [path.dirname(from), path.dirname(to)];
    if (isRoot(before) || isRoot(after) || plan.folders.has(before)) continue;
    if (path.basename(before) === path.basename(after) && (await isMissing(files, before))) {
      plan.folders.set(before, after);
    }
  }

  return { plan, moved };
}

/** A content moved into the folder of a collection joins it, and leaves the one of its old folder */
async function updateFolderCollections(library: Library, moved: { from: string; to: string }[]) {
  const collections = new CollectionsRepositoryImpl();
  const nameOf = (folder: string) => {
    const parent = path.dirname(folder);
    const isRoot = library.folders.some((root) => comparable(root) === comparable(parent));
    return isRoot || path.dirname(parent) === parent ? null : path.basename(parent);
  };

  for (const { from, to } of moved) {
    const where = { libraryId: library.id, folder: to };
    const content =
      library.type === 'Movies'
        ? await MovieModel.findOneBy(where)
        : library.type === 'Shows'
          ? await SeriesModel.findOneBy(where)
          : await AlbumModel.findOneBy(where);
    const [before, after] = [nameOf(from), nameOf(to)];
    if (!content || before === after) continue;

    const current = content.collectionId
      ? await CollectionModel.findOneBy({ id: content.collectionId })
      : null;

    if (after) {
      const target = await collections.add({ title: after });
      if (!target) continue;
      if (library.type === 'Movies') await collections.addMovie(target.id, content.id);
      else if (library.type === 'Shows') await collections.addSeries(target.id, content.id);
      else await collections.addAlbum(target.id, content.id);
      await syncContentImages('collection', target.id);
    } else if (current && current.title === before) {
      if (library.type === 'Movies') await collections.removeMovie(current.id, content.id);
      else if (library.type === 'Shows') await collections.removeSeries(current.id, content.id);
      else await collections.removeAlbum(current.id, content.id);
    }
  }
}

/**
 * Looks for the content of a library that was moved to another folder, root folder or drive, and
 * points what is stored for it to the new place, so the scan does not delete it and analyze it
 * again. Changes `library` as well as the database.
 *
 * @param roots Folders of the library that are accessible
 */
export async function relocateContent(
  files: Files,
  library: Library,
  roots: string[],
): Promise<void> {
  const apply = async (changes: PathChanges) => {
    if (changes.files.size === 0 && changes.folders.size === 0) return;
    await rewriteStoredPaths(changes);
    const saved = await LibraryModel.findOneByOrFail({ id: library.id });
    library.analyzedFiles = saved.analyzedFiles;
    library.analyzedFolders = saved.analyzedFolders;
  };

  await apply({
    files: normalizedSeparators(Object.keys(library.analyzedFiles)),
    folders: normalizedSeparators(await contentFolders(library)),
  });

  const { plan, moved } = await planMoves(files, library, roots);
  await apply(plan);
  await updateFolderCollections(library, moved);

  if (plan.files.size > 0) {
    relocationLogger.info(
      { libraryId: library.id, files: plan.files.size, folders: moved },
      'Moved content updated',
    );
  }
}
