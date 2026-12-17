import { randomUUID } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { executeFfmpeg, executeFfprobe } from './nativeFfmpeg';
import { readMp4Cover } from './mp4Cover';

const MP4_EXTENSIONS = new Set(['.m4a', '.m4b', '.mp4']);

async function saveAsJpeg(source: string, destination: string): Promise<void> {
  await executeFfmpeg(
    [
      '-v',
      'error',
      '-y',
      '-i',
      source,
      '-map',
      '0:v:0',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      '-update',
      '1',
      destination,
    ],
    { lowPriority: true },
  );
}

/**
 * Saves the picture embedded in an audio file (ID3, MP4 or Vorbis cover art) as a JPEG.
 * Returns false when the file has none; throws when it can't be read or written.
 */
export async function extractEmbeddedCover(
  audioPath: string,
  destination: string,
): Promise<boolean> {
  // ffmpeg exposes the cover art of audio files as a video stream
  const data = (await executeFfprobe(audioPath)) as { streams?: Array<{ codec_type?: string }> };
  if (data.streams?.some((stream) => stream.codec_type === 'video')) {
    await saveAsJpeg(audioPath, destination);
    return true;
  }

  // Except the ones in a format that MP4 does not define, like WebP
  if (!MP4_EXTENSIONS.has(path.extname(audioPath).toLowerCase())) return false;
  const cover = await readMp4Cover(audioPath);
  if (!cover) return false;

  const picture = path.join(os.tmpdir(), `seerial-embedded-${randomUUID()}`);
  try {
    await writeFile(picture, cover);
    await saveAsJpeg(picture, destination);
    return true;
  } finally {
    await rm(picture, { force: true });
  }
}
