import {
  mergeProxyProbe,
  parseFfmpegLog,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/ffprobeFallback';

const LOG = `Input #0, matroska,webm, from 'film.mkv':
  Metadata:
    title           : A title
  Duration: 02:56:56.20, start: 0.000000, bitrate: 18768 kb/s
  Stream #0:0(spa): Video: hevc (Main 10), yuv420p10le, 3840x2160, 23.98 fps (default)
      Metadata:
        title           : Main
      Side data:
        DOVI configuration record: version: 1.0
  Stream #0:1(eng): Audio: ac3, 48000 Hz, 5.1(side), fltp, 640 kb/s (default)
  Stream #0:2(spa): Subtitle: dvd_subtitle (default) (forced)
      Metadata:
        title           : Forced
  Stream #0:3(und): Subtitle: subrip
  Stream #0:4: Video: mjpeg (Baseline), 640x360 (attached pic)
`;

describe('parseFfmpegLog', () => {
  it('reads duration, bit rate and streams', () => {
    const file = parseFfmpegLog(LOG);
    expect(file.duration).toBeCloseTo(10616.2);
    expect(file.bitRate).toBe(18768000);
    expect(file.streams.map((s) => [s.index, s.type, s.codec])).toEqual([
      [0, 'Video', 'hevc'],
      [1, 'Audio', 'ac3'],
      [2, 'Subtitle', 'dvd_subtitle'],
      [3, 'Subtitle', 'subrip'],
      [4, 'Video', 'mjpeg'],
    ]);
  });

  it('reads language, title and flags', () => {
    const [video, , forced, undetermined, cover] = parseFfmpegLog(LOG).streams;
    expect(video.language).toBe('spa');
    expect(video.title).toBe('Main');
    expect(forced).toMatchObject({ language: 'spa', title: 'Forced', isDefault: true, isForced: true });
    expect(undetermined.language).toBeUndefined();
    expect(cover.isAttachedPicture).toBe(true);
  });
});

describe('mergeProxyProbe', () => {
  it('restores original indexes, adds the subtitles and takes the format from the original', () => {
    const original = parseFfmpegLog(LOG);
    const copied = original.streams.filter((s) => s.type !== 'Subtitle' && !s.isAttachedPicture);
    const merged = mergeProxyProbe(
      {
        format: { size: 10, duration: 1 },
        streams: [
          { index: 0, codec_type: 'video' },
          { index: 1, codec_type: 'audio' },
        ],
      },
      copied,
      original,
      12345,
    );

    expect(merged.streams.map((s) => [s.index, s.codec_type])).toEqual([
      [0, 'video'],
      [1, 'audio'],
      [2, 'subtitle'],
      [3, 'subtitle'],
    ]);
    expect(merged.streams[2]).toMatchObject({
      codec_name: 'dvd_subtitle',
      tags: { language: 'spa', title: 'Forced' },
      disposition: { default: 1, forced: 1 },
    });
    expect(merged.format).toMatchObject({ size: 12345, bit_rate: 18768000 });
    expect(merged.format.duration).toBeCloseTo(10616.2);
  });
});
