import fs from 'node:fs';
import path from 'node:path';
import { detectLyricsTiming, type LyricsTiming, type SongLyricsTiming } from '@seerial/domain';
import { useCases } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { NotFoundException } from '../web/exceptions/HTTPExceptions';
import { buildLyricLookupCandidates, resolveLyricCandidateMatch } from './MediaDetailsService';

interface SongRef {
  id?: string;
  title: string;
  fileSrc: string;
  trackNumber: number;
}

const MAX_CACHED_FILES = 5000;

/** What each file was the last time it was read: it is only read again when it changes */
const cache = new Map<string, { version: string; timing: LyricsTiming | null }>();

async function timingOfFile(file: string, format: 'ttml' | 'lrc'): Promise<LyricsTiming | null> {
  const stats = await fs.promises.stat(file);
  const version = `${stats.mtimeMs}-${stats.size}`;
  const known = cache.get(file);
  if (known?.version === version) return known.timing;

  const timing = detectLyricsTiming(await fs.promises.readFile(file, 'utf-8'), format);
  if (cache.size >= MAX_CACHED_FILES) cache.clear();
  cache.set(file, { version, timing });
  return timing;
}

/** The original lyrics of a song among the files next to it: the TTML, or the LRC without one */
async function timingOfSong(song: SongRef, lyricFiles: string[]): Promise<LyricsTiming | null> {
  const directory = path.dirname(song.fileSrc);
  const baseName = path.basename(song.fileSrc, path.extname(song.fileSrc));
  const candidates = buildLyricLookupCandidates(baseName, song.title, song.trackNumber);

  for (const format of ['ttml', 'lrc'] as const) {
    const name = lyricFiles.find(
      (file) =>
        path.extname(file).toLowerCase() === `.${format}` &&
        resolveLyricCandidateMatch(file, candidates)?.language === 'original',
    );
    if (!name) continue;
    const timing = await timingOfFile(path.join(directory, name), format).catch(() => null);
    if (timing) return timing;
  }
  return null;
}

/** How the lyrics of each song are synced. Songs without lyrics are left out. */
export async function findLyricsTimings(songs: SongRef[]): Promise<SongLyricsTiming[]> {
  // The songs of an album share their folder: it is listed once
  const folders = new Map<string, Promise<string[]>>();
  const lyricFilesIn = (directory: string) => {
    const listed =
      folders.get(directory) ??
      fs.promises
        .readdir(directory)
        .then((names) =>
          names.filter((n) => /\.(ttml|lrc)$/i.test(n)).sort((a, b) => a.localeCompare(b)),
        )
        .catch(() => []);
    folders.set(directory, listed);
    return listed;
  };

  const found = await Promise.all(
    songs.map(async (song): Promise<SongLyricsTiming[]> => {
      if (!song.id || !song.fileSrc) return [];
      const files = await lyricFilesIn(path.dirname(song.fileSrc));
      const timing = files.length > 0 ? await timingOfSong(song, files) : null;
      return timing ? [{ songId: song.id, timing }] : [];
    }),
  );
  return found.flat();
}

export async function findAlbumLyricsTimings(albumId: string): Promise<SongLyricsTiming[]> {
  const album = await useCases.getAlbumById().execute(albumId);
  if (!album) throw new NotFoundException();
  return findLyricsTimings(album.songs ?? []);
}

export async function findPlayListLyricsTimings(playlistId: string): Promise<SongLyricsTiming[]> {
  const playList = await useCases.getPlayListById().execute(playlistId);
  if (!playList) throw new NotFoundException();
  return findLyricsTimings(playList.songs ?? []);
}
