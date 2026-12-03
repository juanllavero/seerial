import fsPromises from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';

/** A file that yt-dlp is still writing, with its final size already known */
export interface GrowingFile {
  path: string;
  totalBytes: number;
  /** Its fragments are listed at the start, so it can also be served as HLS */
  segmented: boolean;
  failed: () => boolean;
  finished: () => boolean;
}

export const HLS_MIME_TYPE = 'application/vnd.apple.mpegurl';

const POLL_MS = 40;
const CHUNK_BYTES = 64 * 1024;
const CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia']);
/** Offset of the duration inside each header box (version 0, which YouTube uses) */
const DURATION_OFFSETS: Record<string, number> = { mvhd: 24, tkhd: 28, mdhd: 24 };

/**
 * YouTube audio is fragmented MP4 that also declares its duration in the header: AVFoundation
 * adds both and reports twice the length. Zeroes the header durations, keeping every byte in its
 * place. Returns whether the whole `moov` box was in `data`.
 */
export function clearHeaderDurations(data: Buffer): boolean {
  let complete = false;
  const walk = (start: number, end: number) => {
    let offset = start;
    while (offset + 8 <= end) {
      const size = data.readUInt32BE(offset);
      const type = data.toString('latin1', offset + 4, offset + 8);
      if (size < 8 || offset + size > end) return;
      const duration = DURATION_OFFSETS[type];
      if (duration && data[offset + 8] === 0 && size >= duration + 4) {
        data.writeUInt32BE(0, offset + duration);
      }
      if (CONTAINER_BOXES.has(type)) walk(offset + 8, offset + size);
      if (type === 'moov') complete = true;
      offset += size;
    }
  };
  walk(0, data.length);
  return complete;
}

/** Applies `clearHeaderDurations` to a file; false while its header is not fully written */
export async function patchAudioHeader(filePath: string): Promise<boolean> {
  const handle = await fsPromises.open(filePath, 'r+').catch(() => null);
  if (!handle) return false;
  try {
    const buffer = Buffer.alloc(CHUNK_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const header = buffer.subarray(0, bytesRead);
    if (!clearHeaderDurations(header)) return false;
    await handle.write(header, 0, header.length, 0);
    return true;
  } finally {
    await handle.close();
  }
}

export interface SegmentIndex {
  /** Bytes before the index: what a player needs before any fragment */
  initBytes: number;
  segments: { offset: number; bytes: number; seconds: number }[];
}

function parseSegmentIndex(box: Buffer, boxOffset: number): SegmentIndex | null {
  // Version 1 stores the presentation time and the first offset in 64 bits
  const long = box[8] === 1;
  const entries = long ? 40 : 32;
  if (box.length < entries) return null;
  const timescale = box.readUInt32BE(16);
  const firstOffset = long ? Number(box.readBigUInt64BE(28)) : box.readUInt32BE(24);
  const count = box.readUInt16BE(entries - 2);
  if (!timescale || !count || box.length < entries + count * 12) return null;

  const segments: SegmentIndex['segments'] = [];
  let offset = boxOffset + box.length + firstOffset;
  for (let entry = entries; entry < entries + count * 12; entry += 12) {
    const bytes = box.readUInt32BE(entry);
    // The high bit means the entry is another index instead of audio
    if (bytes >= 0x80000000) return null;
    segments.push({ offset, bytes, seconds: box.readUInt32BE(entry + 4) / timescale });
    offset += bytes;
  }
  return { initBytes: boxOffset, segments };
}

/**
 * The `sidx` box that precedes the fragments of YouTube audio: where each one is and how long it
 * lasts. `undefined` while it is not fully in `data`, `null` when the file has no usable one.
 */
export function readSegmentIndex(data: Buffer): SegmentIndex | null | undefined {
  let offset = 0;
  while (offset + 8 <= data.length) {
    const size = data.readUInt32BE(offset);
    const type = data.toString('latin1', offset + 4, offset + 8);
    if (size < 8 || type === 'moof' || type === 'mdat') return null;
    if (offset + size > data.length) return undefined;
    if (type === 'sidx') return parseSegmentIndex(data.subarray(offset, offset + size), offset);
    offset += size;
  }
  return undefined;
}

/** `readSegmentIndex` of a file */
export async function readFileSegmentIndex(
  filePath: string,
): Promise<SegmentIndex | null | undefined> {
  const handle = await fsPromises.open(filePath, 'r').catch(() => null);
  if (!handle) return undefined;
  try {
    const buffer = Buffer.alloc(CHUNK_BYTES);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return readSegmentIndex(buffer.subarray(0, bytesRead));
  } finally {
    await handle.close();
  }
}

/** HLS playlist whose segments are byte ranges of a single fragmented MP4 */
export function buildHlsPlaylist({ initBytes, segments }: SegmentIndex, uri: string): string {
  return [
    '#EXTM3U',
    '#EXT-X-VERSION:7',
    `#EXT-X-TARGETDURATION:${Math.ceil(Math.max(...segments.map((s) => s.seconds)))}`,
    '#EXT-X-PLAYLIST-TYPE:VOD',
    `#EXT-X-MAP:URI="${uri}",BYTERANGE="${initBytes}@0"`,
    ...segments.flatMap(({ offset, bytes, seconds }) => [
      `#EXTINF:${seconds.toFixed(5)},`,
      `#EXT-X-BYTERANGE:${bytes}@${offset}`,
      uri,
    ]),
    '#EXT-X-ENDLIST',
    '',
  ].join('\n');
}

/**
 * Answers with the playlist of a downloaded file; false when it cannot have one. AVPlayer only
 * starts a fragmented MP4 early this way: as a plain file it reads every fragment first.
 */
export async function serveHlsPlaylist(
  filePath: string,
  segmentUri: string,
  res: ServerResponse,
): Promise<boolean> {
  const index = await readFileSegmentIndex(filePath);
  if (!index) return false;
  const playlist = buildHlsPlaylist(index, segmentUri);
  res.writeHead(200, {
    'Content-Type': HLS_MIME_TYPE,
    'Content-Length': Buffer.byteLength(playlist),
  });
  res.end(playlist);
  return true;
}

/** `Range` header → inclusive byte positions, `null` when it cannot be satisfied */
export function parseRange(
  header: string | undefined,
  total: number,
): { start: number; end: number } | null {
  if (!header) return { start: 0, end: total - 1 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(total - Number(match[2]), 0);
  const end = match[1] && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  return start <= end && start < total ? { start, end } : null;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Serves a growing file with ranges, waiting for the bytes that are not downloaded yet */
export async function serveGrowingFile(
  file: GrowingFile,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const range = parseRange(req.headers.range, file.totalBytes);
  if (!range) {
    res.writeHead(416, { 'Content-Range': `bytes */${file.totalBytes}` });
    res.end();
    return;
  }

  const handle = await fsPromises.open(file.path, 'r');
  try {
    res.writeHead(req.headers.range ? 206 : 200, {
      'Content-Type': 'audio/mp4',
      'Accept-Ranges': 'bytes',
      'Content-Length': range.end - range.start + 1,
      ...(req.headers.range
        ? { 'Content-Range': `bytes ${range.start}-${range.end}/${file.totalBytes}` }
        : {}),
    });

    let position = range.start;
    while (position <= range.end && !res.destroyed) {
      // Read before asking: a download that ends right now must not look truncated
      const wasFinished = file.finished();
      const chunk = Buffer.alloc(Math.min(CHUNK_BYTES, range.end - position + 1));
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, position);
      if (bytesRead > 0) {
        position += bytesRead;
        // A connection closed during the read will not emit `close` again
        if (!res.write(chunk.subarray(0, bytesRead)) && !res.destroyed) {
          await new Promise<void>((resolve) => {
            const done = () => {
              res.off('drain', done);
              res.off('close', done);
              resolve();
            };
            res.on('drain', done);
            res.on('close', done);
          });
        }
      } else if (file.failed() || wasFinished) {
        res.destroy();
        return;
      } else {
        await wait(POLL_MS);
      }
    }
    res.end();
  } finally {
    await handle.close();
  }
}
