import fs from 'node:fs/promises';
import path from 'node:path';
import type { SubtitleFile } from '@seerial/domain';
import { messages } from '@/config/messages';
import { listSubtitleFiles } from '../adapters/ffmpeg/externalSubtitles';
import { BadRequestException, NotFoundException } from '../web/exceptions/HTTPExceptions';

const MAX_SUBTITLE_BYTES = 4 * 1024 * 1024;
/** "es", "en", "pt-BR", "es.forced": what goes between the name of the video and ".srt" */
const SUFFIX_RE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,30}[A-Za-z0-9])?$/;

const comparable = (value: string) => value.normalize('NFC').toLowerCase();

function assertSuffix(suffix: string): void {
  if (!SUFFIX_RE.test(suffix) || suffix.includes('..')) {
    throw new BadRequestException(messages.errors.validation.invalidData);
  }
}

/** The text of a subtitle file: UTF-8, or Windows-1252 when it is not valid UTF-8. */
export function decodeSubtitleBuffer(buffer: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(buffer);
  }
}

/** The SRT files named after the video: `<video>.srt` and `<video>.<suffix>.srt`. */
export async function listSrtFiles(videoPath: string): Promise<SubtitleFile[]> {
  const folder = path.dirname(videoPath);
  const base = comparable(path.basename(videoPath, path.extname(videoPath)));
  const names = (await listSubtitleFiles(folder)) ?? [];
  const files: SubtitleFile[] = [];

  for (const name of names.sort((a, b) => a.localeCompare(b))) {
    if (path.extname(name).toLowerCase() !== '.srt') continue;
    const stem = comparable(name.slice(0, -4));
    if (stem !== base && !stem.startsWith(`${base}.`)) continue;

    const stats = await fs.stat(path.join(folder, name));
    files.push({
      suffix: name.normalize('NFC').slice(base.length + 1, -4),
      fileName: name,
      size: stats.size,
      modifiedAt: stats.mtimeMs,
    });
  }
  return files;
}

async function findExisting(videoPath: string, suffix: string): Promise<string | undefined> {
  const wanted = comparable(suffix);
  return (await listSrtFiles(videoPath)).find((file) => comparable(file.suffix) === wanted)
    ?.fileName;
}

export async function readSrtFile(videoPath: string, suffix: string): Promise<string> {
  if (suffix) assertSuffix(suffix);
  const name = await findExisting(videoPath, suffix);
  if (!name) throw new NotFoundException();
  return decodeSubtitleBuffer(await fs.readFile(path.join(path.dirname(videoPath), name)));
}

/** Writes (creating it if needed) an SRT. The previous content is kept as `<file>.bak`. */
export async function writeSrtFile(
  videoPath: string,
  suffix: string,
  content: string,
): Promise<SubtitleFile> {
  assertSuffix(suffix);
  if (typeof content !== 'string' || Buffer.byteLength(content) > MAX_SUBTITLE_BYTES) {
    throw new BadRequestException(messages.errors.validation.invalidData);
  }

  const folder = path.dirname(videoPath);
  const existing = await findExisting(videoPath, suffix);
  const name =
    existing ?? `${path.basename(videoPath, path.extname(videoPath))}.${suffix}.srt`;
  const target = path.join(folder, name);

  if (existing) await fs.copyFile(target, `${target}.bak`);
  await fs.writeFile(target, content, 'utf-8');

  const stats = await fs.stat(target);
  return { suffix, fileName: name, size: stats.size, modifiedAt: stats.mtimeMs };
}

/** Deletes an SRT, keeping a copy as `<file>.bak`. */
export async function deleteSrtFile(videoPath: string, suffix: string): Promise<void> {
  if (suffix) assertSuffix(suffix);
  const name = await findExisting(videoPath, suffix);
  if (!name) throw new NotFoundException();
  const target = path.join(path.dirname(videoPath), name);
  await fs.copyFile(target, `${target}.bak`);
  await fs.unlink(target);
}
