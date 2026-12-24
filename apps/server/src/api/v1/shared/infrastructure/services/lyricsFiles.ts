import fs from 'node:fs';
import path from 'node:path';
import type { LyricFile, LyricFileFormat, LyricFileRef, LyricFileRole } from '@seerial/domain';
import { useCases } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { messages } from '@/config/messages';
import { BadRequestException, NotFoundException } from '../web/exceptions/HTTPExceptions';
import { buildLyricLookupCandidates, resolveLyricCandidateMatch } from './MediaDetailsService';

const MAX_LYRIC_FILE_BYTES = 2 * 1024 * 1024;
const LANGUAGE_RE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/;

interface SongLyricsContext {
  directory: string;
  baseName: string;
  candidates: string[];
}

async function loadContext(songId: string): Promise<SongLyricsContext> {
  const song = await useCases.getSongById().execute(songId);
  if (!song) throw new NotFoundException(messages.errors.notFound.song);

  const baseName = path.basename(song.fileSrc, path.extname(song.fileSrc));
  return {
    directory: path.dirname(song.fileSrc),
    baseName,
    candidates: buildLyricLookupCandidates(baseName, song.title, song.trackNumber),
  };
}

function formatOf(fileName: string): LyricFileFormat | null {
  const ext = path.extname(fileName).toLowerCase();
  return ext === '.ttml' ? 'ttml' : ext === '.lrc' ? 'lrc' : null;
}

/** What a file next to the song is for, or null when the server would not use it. */
function classify(fileName: string, candidates: string[]): LyricFileRef | null {
  const format = formatOf(fileName);
  const match = format ? resolveLyricCandidateMatch(fileName, candidates) : null;
  if (!format || !match) return null;

  if (match.language === 'original') return { format, role: 'original' };
  if (format !== 'lrc') return null;
  if (match.language === 'pronunciation') return { format, role: 'pronunciation' };
  return { format, role: 'translation', language: match.language };
}

function assertRef(ref: LyricFileRef): void {
  const roles: LyricFileRole[] = ['original', 'translation', 'pronunciation'];
  if (!roles.includes(ref.role) || !['ttml', 'lrc'].includes(ref.format)) {
    throw new BadRequestException(messages.errors.validation.invalidData);
  }
  if (ref.role !== 'original' && ref.format !== 'lrc') {
    throw new BadRequestException(messages.errors.validation.invalidData);
  }
  if (ref.role === 'translation') {
    const language = ref.language ?? '';
    if (
      !LANGUAGE_RE.test(language) ||
      ['original', 'pronunciation'].includes(language.toLowerCase())
    ) {
      throw new BadRequestException(messages.errors.validation.invalidData);
    }
  }
}

function sameRef(a: LyricFileRef, b: LyricFileRef): boolean {
  return (
    a.role === b.role &&
    a.format === b.format &&
    (a.role !== 'translation' || a.language?.toLowerCase() === b.language?.toLowerCase())
  );
}

function newFileName(baseName: string, ref: LyricFileRef): string {
  if (ref.role === 'original') return `${baseName}.${ref.format}`;
  if (ref.role === 'pronunciation') return `${baseName}.pronunciation.lrc`;
  return `${baseName}.${ref.language}.lrc`;
}

async function listDirectory(directory: string): Promise<string[]> {
  return (await fs.promises.readdir(directory)).sort((a, b) => a.localeCompare(b));
}

/** Lyric files of the song that the server reads: original, pronunciation and translations. */
export async function listLyricFiles(songId: string): Promise<LyricFile[]> {
  const { directory, candidates } = await loadContext(songId);
  const files: LyricFile[] = [];

  for (const name of await listDirectory(directory)) {
    const ref = classify(name, candidates);
    if (!ref) continue;
    const stats = await fs.promises.stat(path.join(directory, name));
    if (!stats.isFile()) continue;
    files.push({ ...ref, fileName: name, size: stats.size, modifiedAt: stats.mtimeMs });
  }

  return files;
}

async function findExisting(
  ctx: SongLyricsContext,
  ref: LyricFileRef,
): Promise<string | undefined> {
  for (const name of await listDirectory(ctx.directory)) {
    const found = classify(name, ctx.candidates);
    if (found && sameRef(found, ref)) return name;
  }
  return undefined;
}

export async function readLyricFile(songId: string, ref: LyricFileRef): Promise<string> {
  assertRef(ref);
  const ctx = await loadContext(songId);
  const name = await findExisting(ctx, ref);
  if (!name) throw new NotFoundException();
  return fs.promises.readFile(path.join(ctx.directory, name), 'utf-8');
}

/** Writes (creating it if needed) a lyric file. The previous content is kept as `<file>.bak`. */
export async function writeLyricFile(
  songId: string,
  ref: LyricFileRef,
  content: string,
): Promise<LyricFile> {
  assertRef(ref);
  if (typeof content !== 'string' || Buffer.byteLength(content) > MAX_LYRIC_FILE_BYTES) {
    throw new BadRequestException(messages.errors.validation.invalidData);
  }

  const ctx = await loadContext(songId);
  const existing = await findExisting(ctx, ref);
  const name = existing ?? newFileName(ctx.baseName, ref);
  const target = path.join(ctx.directory, name);

  if (existing) await fs.promises.copyFile(target, `${target}.bak`);
  await fs.promises.writeFile(target, content, 'utf-8');

  const stats = await fs.promises.stat(target);
  return { ...ref, fileName: name, size: stats.size, modifiedAt: stats.mtimeMs };
}

/** Deletes a lyric file. A copy is kept as `<file>.bak`. */
export async function deleteLyricFile(songId: string, ref: LyricFileRef): Promise<void> {
  assertRef(ref);
  const ctx = await loadContext(songId);
  const name = await findExisting(ctx, ref);
  if (!name) throw new NotFoundException();

  const target = path.join(ctx.directory, name);
  await fs.promises.copyFile(target, `${target}.bak`);
  await fs.promises.unlink(target);
}
