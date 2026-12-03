import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EXTERNAL_SUBTITLE_ID_BASE } from '@seerial/domain';
import {
  findExternalSubtitles,
  parseExternalSubtitleName,
  resolveExternalSubtitlePath,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/externalSubtitles';

const VIDEO = 'El Señor de los Anillos - La Comunidad del Anillo (2001)';

describe('parseExternalSubtitleName', () => {
  it('reads the language after the name of the video', () => {
    expect(parseExternalSubtitleName(VIDEO, `${VIDEO}.es.srt`)).toMatchObject({
      codec: 'SUBRIP',
      languageTag: 'spa',
      forced: false,
      title: '',
      externalFile: `${VIDEO}.es.srt`,
    });
  });

  it('accepts three-letter codes, English and native names in any case', () => {
    expect(parseExternalSubtitleName('Movie', 'Movie.ENG.srt')?.languageTag).toBe('eng');
    expect(parseExternalSubtitleName('Movie', 'Movie.Spanish.ass')?.languageTag).toBe('spa');
    expect(parseExternalSubtitleName('Movie', 'Movie.Français.vtt')?.languageTag).toBe('fre');
  });

  it('reads the forced and SDH flags and keeps the rest as the title', () => {
    expect(parseExternalSubtitleName('Movie', 'Movie.en.forced.srt')).toMatchObject({
      languageTag: 'eng',
      forced: true,
      displayTitle: '(Forced)(SRT)',
    });
    expect(parseExternalSubtitleName('Movie', 'Movie.en.sdh.srt')?.title).toBe('SDH');
    expect(parseExternalSubtitleName('Movie', 'Movie.spa.Castellano.srt')?.title).toBe(
      'Castellano',
    );
  });

  it('marks the Spanish of Latin America by its region', () => {
    expect(parseExternalSubtitleName('Movie', 'Movie.es-MX.srt')?.title).toBe('Latino');
    expect(parseExternalSubtitleName('Movie', 'Movie.es-ES.srt')?.title).toBe('');
  });

  it('accepts a file with only the name of the video', () => {
    expect(parseExternalSubtitleName('Movie', 'Movie.srt')).toMatchObject({ languageTag: '' });
  });

  it('ignores files of other videos and formats', () => {
    expect(parseExternalSubtitleName('Movie', 'Other.es.srt')).toBeNull();
    expect(parseExternalSubtitleName('Movie', 'Movie 2.es.srt')).toBeNull();
    expect(parseExternalSubtitleName('Movie', 'Movie.es.txt')).toBeNull();
  });

  it('compares the names whatever the Unicode form of their accents', () => {
    const decomposed = `${VIDEO.normalize('NFD')}.es.srt`;
    expect(parseExternalSubtitleName(VIDEO, decomposed)?.languageTag).toBe('spa');
  });
});

describe('findExternalSubtitles', () => {
  let folder: string;

  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'seerial-subs-'));
    for (const file of [
      'Movie.mkv',
      'Movie.es.srt',
      'Movie.en.forced.ass',
      'Other.fr.srt',
      'notes.txt',
    ]) {
      fs.writeFileSync(path.join(folder, file), '');
    }
  });

  afterEach(() => fs.rmSync(folder, { recursive: true, force: true }));

  it('lists the subtitles of the video with ids out of the range of the streams', async () => {
    const tracks = await findExternalSubtitles(path.join(folder, 'Movie.mkv'));

    expect(tracks.map((track) => [track.id, track.externalFile])).toEqual([
      [EXTERNAL_SUBTITLE_ID_BASE, 'Movie.en.forced.ass'],
      [EXTERNAL_SUBTITLE_ID_BASE + 1, 'Movie.es.srt'],
    ]);
  });

  it('resolves only the files found next to the video', async () => {
    const video = path.join(folder, 'Movie.mkv');

    expect(await resolveExternalSubtitlePath(video, 'Movie.es.srt')).toBe(
      path.join(folder, 'Movie.es.srt'),
    );
    expect(await resolveExternalSubtitlePath(video, 'Other.fr.srt')).toBeNull();
    expect(await resolveExternalSubtitlePath(video, '../Movie.es.srt')).toBeNull();
  });

  it('finds nothing when the folder cannot be read', async () => {
    expect(await findExternalSubtitles(path.join(folder, 'missing', 'Movie.mkv'))).toEqual([]);
  });
});
