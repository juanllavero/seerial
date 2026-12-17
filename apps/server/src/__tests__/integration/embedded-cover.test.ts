/** Cover art of M4A files, read with the real ffmpeg */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ffmpeg from 'ffmpeg-static';
import { extractEmbeddedCover } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/embeddedCover';

let folder: string;

const run = (args: string[]) => execFileSync(ffmpeg as string, ['-v', 'error', '-y', ...args]);

function box(type: string, ...content: Buffer[]): Buffer {
  const body = Buffer.concat(content);
  const header = Buffer.alloc(8);
  header.writeUInt32BE(body.length + 8, 0);
  header.write(type, 4, 'latin1');
  return Buffer.concat([header, body]);
}

/** An M4A with the given bytes as its cover, whatever their format, as tag editors write it */
function m4aWithCover(cover: Buffer | null): string {
  const file = path.join(folder, 'song.m4a');
  // Without metadata of its own, and with `moov` at the end so it can grow
  run(['-f', 'lavfi', '-i', 'sine=duration=1', '-c:a', 'aac', '-fflags', '+bitexact', file]);
  if (!cover) return file;

  const source = fs.readFileSync(file);
  let position = 0;
  while (source.toString('latin1', position + 4, position + 8) !== 'moov') {
    position += source.readUInt32BE(position);
  }
  const moov = source.subarray(position + 8, position + source.readUInt32BE(position));
  const children: Buffer[] = [];
  for (let child = 0; child < moov.length; child += moov.readUInt32BE(child)) {
    if (moov.toString('latin1', child + 4, child + 8) !== 'udta') {
      children.push(moov.subarray(child, child + moov.readUInt32BE(child)));
    }
  }

  const handler = box('hdlr', Buffer.alloc(8), Buffer.from('mdirappl'), Buffer.alloc(9));
  const ilst = box('ilst', box('covr', box('data', Buffer.alloc(8), cover)));
  const udta = box('udta', box('meta', Buffer.alloc(4), handler, ilst));
  fs.writeFileSync(
    file,
    Buffer.concat([source.subarray(0, position), box('moov', ...children, udta)]),
  );
  return file;
}

function picture(extension: string): Buffer {
  const file = path.join(folder, `picture.${extension}`);
  run(['-f', 'lavfi', '-i', 'color=c=red:size=64x64', '-frames:v', '1', file]);
  return fs.readFileSync(file);
}

beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'seerial-cover-test-'));
});

afterEach(() => {
  fs.rmSync(folder, { recursive: true, force: true });
});

describe('extractEmbeddedCover', () => {
  it.each(['jpg', 'png', 'webp'])('saves a %s cover as a JPEG', async (extension) => {
    const destination = path.join(folder, 'out.jpg');

    await expect(extractEmbeddedCover(m4aWithCover(picture(extension)), destination)).resolves.toBe(
      true,
    );
    expect(fs.readFileSync(destination).subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  });

  it('answers false when the file has no cover', async () => {
    const destination = path.join(folder, 'out.jpg');

    await expect(extractEmbeddedCover(m4aWithCover(null), destination)).resolves.toBe(false);
    expect(fs.existsSync(destination)).toBe(false);
  });
});
