/**
 * @jest-environment node
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({ useCases: {} }));

import { findLyricsTimings } from '@/api/v1/shared/infrastructure/services/lyricsTimings';

describe('timings of the lyrics of an album', () => {
  let folder: string;
  const song = (id: string, name: string, trackNumber: number) => ({
    id,
    title: name,
    trackNumber,
    fileSrc: path.join(folder, `${name}.flac`),
  });
  const write = (name: string, content: string) =>
    fs.writeFileSync(path.join(folder, name), content);

  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'lyrics-timings-'));
  });
  afterEach(() => fs.rmSync(folder, { recursive: true, force: true }));

  it('tells how each song is synced, and leaves out the ones without lyrics', async () => {
    write(
      'Words.ttml',
      '<tt xmlns="http://www.w3.org/ns/ttml"><body><div><p begin="1.0" end="2.0"><span begin="1.0" end="2.0">Hi</span></p></div></body></tt>',
    );
    write('Words.lrc', '[00:01.00]Hi');
    write('Lines.lrc', '[00:01.00]Hello\n[00:02.00]World');
    write('Plain.lrc', 'Hello\nWorld');

    const songs = [
      song('w', 'Words', 1),
      song('l', 'Lines', 2),
      song('p', 'Plain', 3),
      song('n', 'Nothing', 4),
    ];
    expect(await findLyricsTimings(songs)).toEqual([
      { songId: 'w', timing: 'Word' },
      { songId: 'l', timing: 'Line' },
      { songId: 'p', timing: 'None' },
    ]);
  });

  it('notices when a file changes, and survives a folder that is not there', async () => {
    write('Song.lrc', 'Hello');
    const one = song('s', 'Song', 1);
    expect(await findLyricsTimings([one])).toEqual([{ songId: 's', timing: 'None' }]);
    write('Song.lrc', '[00:01.00]Hello');
    expect(await findLyricsTimings([one])).toEqual([{ songId: 's', timing: 'Line' }]);
    expect(
      await findLyricsTimings([{ ...one, fileSrc: path.join(folder, 'gone', 'Song.flac') }]),
    ).toEqual([]);
  });
});
