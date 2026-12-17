import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AlbumFileTags, AudioInfo } from '@seerial/domain';
import type { ArtistsRepositoryPort } from '@/api/v1/artists/application/ports/ArtistsRepositoryPort';
import { getAudioInfo } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo';
import { extractEmbeddedCover } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/embeddedCover';
import { artworkService } from '@/api/v1/shared/infrastructure/services/artwork/ArtworkService';
import { saveContentFields } from '@/api/v1/shared/infrastructure/services/artwork/contentArtwork';
import { mergeFileTags, type TagMergeOptions } from '@/api/v1/songs/application/services/fileTags';
import logger from '@/utils/logger';
import { yearFromTagDate } from '@/utils/tagYear';
import type { Album } from '../../domain/Album';
import type { AlbumsRepositoryPort } from '../ports/AlbumsRepositoryPort';

const syncLogger = logger.child({ category: 'Album File Sync' });

type ReadAudioInfo = (filePath: string) => Promise<AudioInfo | undefined>;
type ExtractCover = (audioPath: string, destination: string) => Promise<boolean>;

/** The value most files agree on: one track taken from a compilation does not rename the album */
function mostCommon<T>(values: T[], empty: T): T {
  const counts = new Map<string, { value: T; count: number }>();
  for (const value of values) {
    const key = JSON.stringify(value);
    if (key === JSON.stringify(empty)) continue;
    counts.set(key, { value, count: (counts.get(key)?.count ?? 0) + 1 });
  }

  let best = { value: empty, count: 0 };
  for (const entry of counts.values()) if (entry.count > best.count) best = entry;
  return best.value;
}

export function albumFileTags(infos: AudioInfo[]): AlbumFileTags {
  return {
    title: mostCommon(infos.map((info) => info.album || ''), ''),
    year: mostCommon(infos.map((info) => yearFromTagDate(info.date) || ''), ''),
    genres: mostCommon(infos.map((info) => info.genres || []), []),
    artists: [...mostCommon(infos.map((info) => info.artists || []), [])].sort(),
  };
}

const hashFile = (file: string) => createHash('sha1').update(fs.readFileSync(file)).digest('hex');

/**
 * Keeps the data an album takes from its files (title, year, genres, artists and, when it has no
 * other, its cover) up to date when those files are replaced.
 */
export class AlbumFileSyncService {
  constructor(
    private readonly albumsRepo: AlbumsRepositoryPort,
    private readonly artistsRepo: ArtistsRepositoryPort,
    private readonly readAudioInfo: ReadAudioInfo = getAudioInfo,
    private readonly extractCover: ExtractCover = extractEmbeddedCover,
  ) {}

  async sync(albumId: string, files: string[], options: TagMergeOptions): Promise<void> {
    const album = await this.albumsRepo.findById(albumId, false);
    if (!album || files.length === 0) return;
    // Albums scanned before their tags were remembered are read once
    if (album.fileTags && !options.fileChanged && !options.force) return;

    const infos: AudioInfo[] = [];
    for (const file of files) {
      const info = await this.readAudioInfo(file);
      if (info) infos.push(info);
    }
    if (infos.length === 0) return;

    await this.syncTags(album, albumFileTags(infos), options);
    if (options.fileChanged || options.force) await this.syncCover(album, files, !!options.force);
  }

  private async syncTags(album: Album, tags: AlbumFileTags, options: TagMergeOptions) {
    const linked = (album.albumArtists ?? []).flatMap((link) => (link.artist ? [link.artist] : []));
    const current = {
      title: album.title,
      year: album.year || '',
      genres: album.genres ?? [],
      artists: linked.map((artist) => artist.name).sort(),
    };

    const { patch, remember } = mergeFileTags<AlbumFileTags>(
      current,
      album.fileTags,
      tags,
      options,
    );
    const { artists, ...fields } = patch;

    if (artists) {
      for (const artist of linked) {
        if (!artists.includes(artist.name)) {
          await this.albumsRepo.removeArtistFromAlbum(artist.id, album.id);
        }
      }
      for (const name of artists) {
        if (current.artists.includes(name)) continue;
        const artist =
          (await this.artistsRepo.getByName(name)) ?? (await this.artistsRepo.add({ name }));
        if (artist?.id) await this.albumsRepo.addArtistToAlbum(artist.id, album.id);
      }
    }

    const changes: Partial<Album> = { ...fields };
    // A new name may be in Japanese, Korean or Chinese: look up its international one again
    if (fields.title !== undefined || artists) changes.internationalNamesAt = null;
    if (remember) changes.fileTags = remember;
    if (Object.keys(changes).length > 0) await this.albumsRepo.update(album.id, changes);
  }

  /**
   * The picture embedded in the songs becomes the cover of an album that has none, or whose cover
   * is the one written here before. When the user asks for it, it also replaces another cover,
   * which is kept next to it as cover-previous.
   */
  private async syncCover(album: Album, files: string[], force: boolean): Promise<void> {
    const temporaryFile = path.join(os.tmpdir(), `seerial-cover-${randomUUID()}.jpg`);
    try {
      if (!(await this.extractFirstCover(files, temporaryFile))) return;

      const current = (await artworkService.find('album', album)).coverSrc;
      if (current) {
        const currentHash = hashFile(current);
        if (currentHash === hashFile(temporaryFile)) return;
        if (currentHash !== album.embeddedCoverHash) {
          if (!force) return;
          fs.copyFileSync(
            current,
            path.join(path.dirname(current), `cover-previous${path.extname(current)}`),
          );
        }
      }

      const saved = await artworkService.set('album', album, 'coverSrc', fs.readFileSync(temporaryFile));
      await saveContentFields('album', album.id, {
        coverSrc: saved,
        embeddedCoverHash: hashFile(saved),
      });
    } catch (error) {
      syncLogger.warn({ error, albumId: album.id }, 'Failed to update the cover from the songs');
    } finally {
      fs.rmSync(temporaryFile, { force: true });
    }
  }

  private async extractFirstCover(files: string[], destination: string): Promise<boolean> {
    for (const file of files) {
      if (await this.extractCover(file, destination).catch(() => false)) return true;
    }
    return false;
  }
}
