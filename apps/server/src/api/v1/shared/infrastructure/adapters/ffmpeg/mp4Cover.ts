import { type FileHandle, open } from 'node:fs/promises';

/** A cover bigger than this is not a cover */
const MAX_COVER_BYTES = 50 * 1024 * 1024;

interface Box {
  /** Where its content starts and ends in the file */
  start: number;
  end: number;
}

async function read(file: FileHandle, position: number, length: number): Promise<Buffer | null> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await file.read(buffer, 0, length, position);
  return bytesRead === length ? buffer : null;
}

async function findBox(file: FileHandle, type: string, within: Box): Promise<Box | null> {
  let position = within.start;
  while (position + 8 <= within.end) {
    const header = await read(file, position, 8);
    if (!header) return null;

    let size = header.readUInt32BE(0);
    let headerSize = 8;
    if (size === 1) {
      const large = await read(file, position + 8, 8);
      if (!large) return null;
      size = Number(large.readBigUInt64BE(0));
      headerSize = 16;
    } else if (size === 0) {
      size = within.end - position;
    }
    if (size < headerSize || position + size > within.end) return null;

    if (header.toString('latin1', 4, 8) === type) {
      return { start: position + headerSize, end: position + size };
    }
    position += size;
  }
  return null;
}

/**
 * Bytes of the cover art of an MP4 file (M4A), as they are stored, or null when it has none.
 *
 * ffmpeg only exposes the covers in the formats the container defines (JPEG, PNG and BMP), but some
 * tag editors also embed WebP images, which would otherwise look like no cover at all.
 */
export async function readMp4Cover(filePath: string): Promise<Buffer | null> {
  const file = await open(filePath, 'r');
  try {
    let box: Box | null = { start: 0, end: (await file.stat()).size };
    for (const type of ['moov', 'udta', 'meta', 'ilst', 'covr', 'data']) {
      box = await findBox(file, type, box);
      if (!box) return null;
      // `meta` has a version and flags before its children, `data` a type and a locale
      if (type === 'meta') box.start += 4;
      if (type === 'data') box.start += 8;
    }

    const length = box.end - box.start;
    if (length <= 0 || length > MAX_COVER_BYTES) return null;
    return await read(file, box.start, length);
  } finally {
    await file.close();
  }
}
