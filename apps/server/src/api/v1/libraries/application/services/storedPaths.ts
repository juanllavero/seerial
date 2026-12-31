import path from 'node:path';
import { AlbumModel } from '@/api/v1/albums/infrastructure/persistence/models/AlbumModel';
import { ArtistModel } from '@/api/v1/artists/infrastructure/persistence/models/ArtistModel';
import { MusicDownloadJobModel } from '@/api/v1/catalog/infrastructure/persistence/models/MusicDownloadJobModel';
import { CollectionModel } from '@/api/v1/collections/infrastructure/persistence/models/CollectionModel';
import { LibraryModel } from '@/api/v1/libraries/infrastructure/persistence/models/LibraryModel';
import { MovieModel } from '@/api/v1/movies/infrastructure/persistence/models/MovieModel';
import { PlayListModel } from '@/api/v1/playlists/infrastructure/persistence/models/PlayListModel';
import { SeasonModel } from '@/api/v1/seasons/infrastructure/persistence/models/SeasonModel';
import { SeriesModel } from '@/api/v1/series/infrastructure/persistence/models/SeriesModel';
import { SongModel } from '@/api/v1/songs/infrastructure/persistence/models/SongModel';
import { VideoModel } from '@/api/v1/videos/infrastructure/persistence/models/VideoModel';

/** Every table that stores paths of files of the libraries */
const MODELS = [
  MovieModel,
  SeriesModel,
  SeasonModel,
  VideoModel,
  AlbumModel,
  SongModel,
  PlayListModel,
  CollectionModel,
  ArtistModel,
  MusicDownloadJobModel,
];

export const slashes = (value: string) => value.replace(/\\/g, '/');

export interface PathChanges {
  /** Files that are now in another place */
  files: Map<string, string>;
  /** Folders that are now in another place, with everything inside them */
  folders: Map<string, string>;
}

/** The new value of a stored path, or the same value when it has not changed */
export function createRewriter({ files, folders }: PathChanges) {
  const bySlashes = (map: Map<string, string>) =>
    new Map([...map].map(([from, to]) => [slashes(from), to]));
  const fileMap = bySlashes(files);
  const folderMap = bySlashes(folders);
  // The deepest folder wins
  const prefixes = [...folderMap].sort(([a], [b]) => b.length - a.length);

  /** `isFolder` for the fields with the folder of a content, which a loose movie has in its file */
  return (value: string, isFolder = false): string => {
    const key = slashes(value);
    const exact = isFolder
      ? (folderMap.get(key) ?? fileMap.get(key))
      : (fileMap.get(key) ?? folderMap.get(key));
    if (exact !== undefined) return exact;

    const prefix = prefixes.find(([from]) => key.startsWith(`${from}/`));
    return prefix ? path.normalize(`${prefix[1]}${key.slice(prefix[0].length)}`) : value;
  };
}

/** Changes the paths in the database. Ids stay, and with them everything that is stored for them */
export async function rewriteStoredPaths(changes: PathChanges): Promise<void> {
  if (changes.files.size === 0 && changes.folders.size === 0) return;
  const rewrite = createRewriter(changes);

  const rewriteValue = (value: unknown, isFolder: boolean): unknown => {
    if (typeof value === 'string') return rewrite(value, isFolder);
    if (Array.isArray(value)) return value.map((item) => rewriteValue(item, isFolder));
    if (value?.constructor !== Object) return value;
    return Object.fromEntries(
      Object.entries(value as object).map(([key, item]) => [key, rewriteValue(item, isFolder)]),
    );
  };

  for (const model of MODELS) {
    const repository = (model as typeof MovieModel).getRepository();
    const columns = repository.metadata.columns.filter((column) => !column.isPrimary);

    for (const row of (await repository.find()) as unknown as Record<string, unknown>[]) {
      const changed: Record<string, unknown> = {};
      for (const { propertyName } of columns) {
        const value = rewriteValue(row[propertyName], propertyName === 'folder');
        if (JSON.stringify(value) !== JSON.stringify(row[propertyName])) {
          changed[propertyName] = value;
        }
      }
      if (Object.keys(changed).length > 0) await repository.update(row.id as string, changed);
    }
  }

  const rewriteKeys = (map: Record<string, string> | undefined, isFolder: boolean) =>
    Object.fromEntries(Object.entries(map ?? {}).map(([key, id]) => [rewrite(key, isFolder), id]));

  for (const library of await LibraryModel.find()) {
    await LibraryModel.update(library.id, {
      analyzedFiles: rewriteKeys(library.analyzedFiles, false),
      analyzedFolders: rewriteKeys(library.analyzedFolders, true),
      ...(library.backgroundSrc && { backgroundSrc: rewrite(library.backgroundSrc) }),
    });
  }
}
