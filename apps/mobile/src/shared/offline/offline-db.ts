import type { LyricsLine, MusicTrack } from '@seerial/domain';
import * as SQLite from 'expo-sqlite';

export type OfflineState = 'queued' | 'downloading' | 'done' | 'failed';

export interface OfflineTrack {
  track: MusicTrack;
  state: OfflineState;
  /** 0..1 */
  progress: number;
  fileUri: string | null;
  size: number;
  /** Downloaded on its own (not only as part of an album or playlist) */
  standalone: boolean;
  isAtmos: boolean;
  error: string | null;
  downloadedAt: number;
}

export interface OfflineCollection {
  type: 'album' | 'playlist';
  id: string;
  title: string;
  subtitle?: string;
  coverSrc?: string | null;
  images?: string[];
  trackIds: string[];
  downloadedAt: number;
}

let database: SQLite.SQLiteDatabase | null = null;

/** Device database of the "Downloaded" section: it works without the server */
function db(): SQLite.SQLiteDatabase {
  if (database) return database;
  database = SQLite.openDatabaseSync('seerial-offline.db');
  database.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS tracks (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collections (
      key TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lyrics (
      song_id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS covers (
      src TEXT PRIMARY KEY NOT NULL,
      uri TEXT NOT NULL
    );
  `);
  return database;
}

export const collectionKey = (type: OfflineCollection['type'], id: string) => `${type}:${id}`;

function parse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export const offlineDb = {
  loadTracks(): OfflineTrack[] {
    return db()
      .getAllSync<{ data: string }>('SELECT data FROM tracks')
      .map((row) => parse<OfflineTrack>(row.data))
      .filter((track): track is OfflineTrack => !!track);
  },

  saveTrack(entry: OfflineTrack): void {
    db().runSync(
      'INSERT OR REPLACE INTO tracks (id, data) VALUES (?, ?)',
      entry.track.id,
      JSON.stringify(entry),
    );
  },

  deleteTrack(id: string): void {
    db().runSync('DELETE FROM tracks WHERE id = ?', id);
    db().runSync('DELETE FROM lyrics WHERE song_id = ?', id);
  },

  loadCollections(): OfflineCollection[] {
    return db()
      .getAllSync<{ data: string }>('SELECT data FROM collections')
      .map((row) => parse<OfflineCollection>(row.data))
      .filter((collection): collection is OfflineCollection => !!collection);
  },

  saveCollection(collection: OfflineCollection): void {
    db().runSync(
      'INSERT OR REPLACE INTO collections (key, data) VALUES (?, ?)',
      collectionKey(collection.type, collection.id),
      JSON.stringify(collection),
    );
  },

  deleteCollection(type: OfflineCollection['type'], id: string): void {
    db().runSync('DELETE FROM collections WHERE key = ?', collectionKey(type, id));
  },

  getLyrics(songId: string): LyricsLine[] | null {
    const row = db().getFirstSync<{ data: string }>(
      'SELECT data FROM lyrics WHERE song_id = ?',
      songId,
    );
    return row ? parse<LyricsLine[]>(row.data) : null;
  },

  saveLyrics(songId: string, lyrics: LyricsLine[]): void {
    db().runSync(
      'INSERT OR REPLACE INTO lyrics (song_id, data) VALUES (?, ?)',
      songId,
      JSON.stringify(lyrics),
    );
  },

  loadCovers(): Record<string, string> {
    const covers: Record<string, string> = {};
    for (const row of db().getAllSync<{ src: string; uri: string }>(
      'SELECT src, uri FROM covers',
    )) {
      covers[row.src] = row.uri;
    }
    return covers;
  },

  saveCover(src: string, uri: string): void {
    db().runSync('INSERT OR REPLACE INTO covers (src, uri) VALUES (?, ?)', src, uri);
  },

  clear(): void {
    db().execSync(
      'DELETE FROM tracks; DELETE FROM collections; DELETE FROM lyrics; DELETE FROM covers;',
    );
  },
};
