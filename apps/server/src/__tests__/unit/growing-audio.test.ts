import {
  buildHlsPlaylist,
  clearHeaderDurations,
  parseRange,
  readSegmentIndex,
} from '@/api/v1/catalog/infrastructure/services/GrowingAudio';

const box = (type: string, body: Buffer) => {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(body.length + 8, 0);
  header.write(type, 4, 'latin1');
  return Buffer.concat([header, body]);
};

/** Version 0 `sidx` with a timescale of 1000; `references` are [bytes, milliseconds] */
const sidx = (references: [number, number][]) => {
  const body = Buffer.alloc(24 + references.length * 12);
  body.writeUInt32BE(1000, 8);
  body.writeUInt16BE(references.length, 22);
  references.forEach(([bytes, duration], index) => {
    body.writeUInt32BE(bytes, 24 + index * 12);
    body.writeUInt32BE(duration, 28 + index * 12);
  });
  return box('sidx', body);
};

const ftyp = box('ftyp', Buffer.alloc(16));
const mvhd = box('mvhd', Buffer.alloc(100, 1));
mvhd[8] = 0;
const moov = box('moov', mvhd);
const init = ftyp.length + moov.length;

describe('readSegmentIndex', () => {
  const index = sidx([
    [500, 10_000],
    [300, 4_500],
  ]);
  const file = Buffer.concat([ftyp, moov, index, box('moof', Buffer.alloc(8))]);

  it('locates every fragment', () => {
    const first = init + index.length;
    expect(readSegmentIndex(file)).toEqual({
      initBytes: init,
      segments: [
        { offset: first, bytes: 500, seconds: 10 },
        { offset: first + 500, bytes: 300, seconds: 4.5 },
      ],
    });
  });

  it('waits while the index is not fully written', () => {
    expect(readSegmentIndex(file.subarray(0, init))).toBeUndefined();
    expect(readSegmentIndex(file.subarray(0, init + 20))).toBeUndefined();
  });

  it('is null for a file without a usable index', () => {
    const plain = Buffer.concat([ftyp, moov, box('mdat', Buffer.alloc(8))]);
    expect(readSegmentIndex(plain)).toBeNull();
    // A reference to another index (high bit) instead of audio
    const nested = Buffer.concat([ftyp, moov, sidx([[0x80000010, 1000]])]);
    expect(readSegmentIndex(nested)).toBeNull();
  });
});

describe('buildHlsPlaylist', () => {
  it('lists the fragments as byte ranges of the stream', () => {
    const playlist = buildHlsPlaylist(
      {
        initBytes: 100,
        segments: [
          { offset: 150, bytes: 500, seconds: 9.98 },
          { offset: 650, bytes: 300, seconds: 4.5 },
        ],
      },
      'stream?token=abc',
    );

    expect(playlist).toContain('#EXT-X-TARGETDURATION:10\n');
    expect(playlist).toContain('#EXT-X-MAP:URI="stream?token=abc",BYTERANGE="100@0"\n');
    expect(playlist).toContain('#EXTINF:4.50000,\n#EXT-X-BYTERANGE:300@650\nstream?token=abc\n');
    expect(playlist.endsWith('#EXT-X-ENDLIST\n')).toBe(true);
  });
});

describe('growing file helpers', () => {
  it('zeroes the header duration without moving any byte', () => {
    const header = Buffer.concat([ftyp, moov]);
    const durationAt = ftyp.length + 8 + 24;

    expect(clearHeaderDurations(header.subarray(0, header.length - 1))).toBe(false);
    expect(clearHeaderDurations(header)).toBe(true);
    expect(header.readUInt32BE(durationAt)).toBe(0);
    expect(header).toHaveLength(init);
  });

  it('parses byte ranges', () => {
    expect(parseRange(undefined, 100)).toEqual({ start: 0, end: 99 });
    expect(parseRange('bytes=10-', 100)).toEqual({ start: 10, end: 99 });
    expect(parseRange('bytes=10-500', 100)).toEqual({ start: 10, end: 99 });
    expect(parseRange('bytes=-20', 100)).toEqual({ start: 80, end: 99 });
    expect(parseRange('bytes=100-', 100)).toBeNull();
    expect(parseRange('chunks=1-2', 100)).toBeNull();
  });
});
