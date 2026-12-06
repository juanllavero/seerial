/**
 * Keyframe times from the index (Cues) of a Matroska file. Reading it takes milliseconds, while
 * seeking through a 100 GB film with ffprobe takes most of a minute.
 */
import { open } from 'node:fs/promises';

const ID = {
  ebml: 0x1a45dfa3,
  segment: 0x18538067,
  seekHead: 0x114d9b74,
  seek: 0x4dbb,
  seekId: 0x53ab,
  seekPosition: 0x53ac,
  info: 0x1549a966,
  timestampScale: 0x2ad7b1,
  tracks: 0x1654ae6b,
  trackEntry: 0xae,
  trackNumber: 0xd7,
  trackType: 0x83,
  cluster: 0x1f43b675,
  cues: 0x1c53bb6b,
  cuePoint: 0xbb,
  cueTime: 0xb3,
  cueTrackPositions: 0xb7,
  cueTrack: 0xf7,
};
const VIDEO_TRACK = 1;
const DEFAULT_TIMESTAMP_SCALE = 1_000_000;
/** An index bigger than this is not a real one */
const MAX_ELEMENT_SIZE = 32 * 1024 * 1024;
/** ID plus size */
const MAX_HEADER = 12;

interface Element {
  id: number;
  /** Offset of the content */
  start: number;
  size: number;
}

/** EBML variable length integer. The ID keeps its length marker, the size does not. */
function readNumber(data: Buffer, offset: number, keepMarker: boolean) {
  const first = data[offset];
  if (!first) return null;
  const length = Math.clz32(first) - 23;
  if (offset + length > data.length) return null;
  let value = keepMarker ? first : first & (0xff >> length);
  for (let i = 1; i < length; i++) value = value * 256 + data[offset + i];
  return { value, length };
}

function readHeader(data: Buffer, offset: number): Element | null {
  const id = readNumber(data, offset, true);
  if (!id) return null;
  const size = readNumber(data, offset + id.length, false);
  if (!size) return null;
  return { id: id.value, start: offset + id.length + size.length, size: size.value };
}

function children(data: Buffer): Array<{ id: number; data: Buffer }> {
  const result: Array<{ id: number; data: Buffer }> = [];
  let offset = 0;
  while (offset < data.length) {
    const element = readHeader(data, offset);
    if (!element) break;
    const end = element.start + element.size;
    result.push({ id: element.id, data: data.subarray(element.start, end) });
    offset = end;
  }
  return result;
}

const uint = (data: Buffer | undefined): number =>
  data ? data.reduce((value, byte) => value * 256 + byte, 0) : 0;

const child = (data: Buffer, id: number) => children(data).find((item) => item.id === id)?.data;

/** Seconds (with the timestamps of the file) of the video keyframes, or null without an index. */
export async function readMatroskaKeyframes(file: string): Promise<number[] | null> {
  const handle = await open(file, 'r');
  try {
    const read = async (position: number, length: number) => {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, position);
      return buffer.subarray(0, bytesRead);
    };
    const headerAt = async (position: number): Promise<Element | null> => {
      const element = readHeader(await read(position, MAX_HEADER), 0);
      return element && { ...element, start: position + element.start };
    };
    const contentOf = async (position: number | undefined, id: number) => {
      if (position === undefined) return undefined;
      const element = await headerAt(position);
      if (element?.id !== id || element.size > MAX_ELEMENT_SIZE) return undefined;
      return read(element.start, element.size);
    };

    const head = await headerAt(0);
    if (head?.id !== ID.ebml) return null;
    const segment = await headerAt(head.start + head.size);
    if (segment?.id !== ID.segment) return null;

    // Where each section is: written in the SeekHead, or found before the first cluster
    const positions = new Map<number, number>();
    // mkvmerge keeps a second SeekHead at the end of the file, the one that lists the Cues
    const seekHeads = new Set<number>();
    const readSeekHead = async (at: number) => {
      const content = await contentOf(at, ID.seekHead);
      for (const seek of content ? children(content) : []) {
        if (seek.id !== ID.seek) continue;
        const target = child(seek.data, ID.seekPosition);
        if (!target) continue;
        const id = uint(child(seek.data, ID.seekId));
        if (id === ID.seekHead) seekHeads.add(segment.start + uint(target));
        else positions.set(id, segment.start + uint(target));
      }
    };
    let position = segment.start;
    for (let i = 0; i < 32; i++) {
      const element = await headerAt(position);
      if (!element || element.id === ID.cluster) break;
      if (element.id === ID.seekHead) seekHeads.add(position);
      else if (!positions.has(element.id)) positions.set(element.id, position);
      position = element.start + element.size;
    }
    // A Set also visits what is added while going through it
    for (const at of seekHeads) {
      if (seekHeads.size > 8) break;
      await readSeekHead(at);
    }

    const info = await contentOf(positions.get(ID.info), ID.info);
    const tracks = await contentOf(positions.get(ID.tracks), ID.tracks);
    const cues = await contentOf(positions.get(ID.cues), ID.cues);
    if (!tracks || !cues) return null;

    const scale = (info && uint(child(info, ID.timestampScale))) || DEFAULT_TIMESTAMP_SCALE;
    const video = children(tracks).find(
      (track) =>
        track.id === ID.trackEntry && uint(child(track.data, ID.trackType)) === VIDEO_TRACK,
    );
    if (!video) return null;
    const videoNumber = uint(child(video.data, ID.trackNumber));

    const times: number[] = [];
    for (const point of children(cues)) {
      if (point.id !== ID.cuePoint) continue;
      const parts = children(point.data);
      const isVideo = parts.some(
        (part) =>
          part.id === ID.cueTrackPositions &&
          uint(child(part.data, ID.cueTrack)) === videoNumber,
      );
      const time = parts.find((part) => part.id === ID.cueTime)?.data;
      if (isVideo && time) times.push((uint(time) * scale) / 1e9);
    }
    return times.length > 1 ? times : null;
  } finally {
    await handle.close();
  }
}
