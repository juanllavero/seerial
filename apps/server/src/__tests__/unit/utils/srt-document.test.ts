/**
 * @jest-environment node
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cueAt,
  cuesFromText,
  cuesToSrt,
  findCueProblems,
  formatSrtTime,
  parseSrt,
  serializeSrt,
  shiftCues,
} from '@seerial/domain';
import {
  decodeSubtitleBuffer,
  deleteSrtFile,
  listSrtFiles,
  readSrtFile,
  writeSrtFile,
} from '@/api/v1/shared/infrastructure/services/subtitleFiles';

describe('srt document', () => {
  it('reads and writes the cues of an SRT', () => {
    const source =
      '\uFEFF1\r\n00:00:01,500 --> 00:00:03,000\r\nHola\r\nmundo\r\n\r\n2\r\n00:01:05.250 --> 00:01:07,000\r\nAdiós\r\n';
    const cues = parseSrt(source);
    expect(cues).toEqual([
      { start: 1.5, end: 3, text: 'Hola\nmundo' },
      { start: 65.25, end: 67, text: 'Adiós' },
    ]);
    expect(parseSrt(serializeSrt(cues))).toEqual(cues);
    expect(serializeSrt(cues)).toContain('00:01:05,250 --> 00:01:07,000');
  });

  it('writes the cues in order and numbers them', () => {
    const out = serializeSrt([
      { start: 5, end: 6, text: 'b' },
      { start: 1, end: 2, text: 'a' },
      { start: 9, end: 10, text: '   ' },
    ]);
    expect(out).toBe('1\n00:00:01,000 --> 00:00:02,000\na\n\n2\n00:00:05,000 --> 00:00:06,000\nb\n');
    expect(formatSrtTime(3725.5)).toBe('01:02:05,500');
  });

  it('shifts every cue and spots the ones that overlap', () => {
    const cues = [
      { start: 1, end: 3, text: 'a' },
      { start: 2, end: 4, text: 'b' },
    ];
    expect(findCueProblems(cues)).toEqual([0]);
    expect(shiftCues(cues, 2).cues[0]).toEqual({ start: 3, end: 5, text: 'a' });
    expect(shiftCues(cues, -5).applied).toBe(-1);
  });
});

describe('editor cues', () => {
  it('keeps the text of cues that are not synced yet when writing', () => {
    const cues = cuesFromText('one\n\n two \nthree');
    cues[0] = { ...cues[0], start: 10, end: 12 };
    const { cues: srt, unsynced } = cuesToSrt(cues);
    expect(unsynced).toBe(2);
    expect(srt.map((c) => c.text)).toEqual(['one', 'two', 'three']);
    expect(srt[1].start).toBeGreaterThan(12);
    expect(srt[2].start).toBeGreaterThan(srt[1].start);
  });

  it('finds the cue on screen', () => {
    const cues = [
      { text: 'a', start: 1, end: 2 },
      { text: 'b', start: 3, end: null },
    ];
    expect(cueAt(cues, 1.5)).toBe(0);
    expect(cueAt(cues, 2.5)).toBe(-1);
    expect(cueAt(cues, 3.5)).toBe(1);
  });
});

describe('subtitle files next to a video', () => {
  it('lists, writes, reads and deletes the SRT of a video', async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'srt-'));
    const video = path.join(folder, 'Concert.mkv');
    fs.writeFileSync(video, '');
    fs.writeFileSync(path.join(folder, 'Concert.en.srt'), '1\n00:00:01,000 --> 00:00:02,000\nHi\n');
    fs.writeFileSync(path.join(folder, 'Other.es.srt'), '');

    expect((await listSrtFiles(video)).map((f) => f.suffix)).toEqual(['en']);

    const saved = await writeSrtFile(video, 'es', '1\n00:00:01,000 --> 00:00:02,000\nHola\n');
    expect(saved.fileName).toBe('Concert.es.srt');
    expect(await readSrtFile(video, 'es')).toContain('Hola');

    await writeSrtFile(video, 'es', 'new');
    expect(fs.existsSync(path.join(folder, 'Concert.es.srt.bak'))).toBe(true);

    await expect(writeSrtFile(video, '../x', 'a')).rejects.toBeDefined();
    await deleteSrtFile(video, 'es');
    expect((await listSrtFiles(video)).map((f) => f.suffix)).toEqual(['en']);
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it('reads Windows-1252 files', () => {
    expect(decodeSubtitleBuffer(Buffer.from([0x41, 0xf1, 0x6f]))).toBe('Año');
  });
});
