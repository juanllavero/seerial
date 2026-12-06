import {
  planBitrate,
  planPlayback,
  type SourceMedia,
} from '@/api/v1/videos/application/services/PlaybackPlan';
import {
  buildHlsArguments,
  buildPlaylist,
  fixedBoundaries,
  keyframeBoundaries,
} from '@/api/v1/videos/infrastructure/services/transcoding/hlsArguments';
import { parseSource } from '@/api/v1/videos/infrastructure/services/transcoding/probeSource';

/** A UHD remux: HEVC HDR with TrueHD 7.1 */
const source: SourceMedia = {
  duration: 60,
  startTime: 0,
  bitrate: 60000,
  video: {
    codec: 'hevc',
    width: 3840,
    height: 1600,
    hdr: true,
    interlaced: false,
    bitrate: 55000,
  },
  audio: [
    { index: 1, codec: 'truehd', channels: 8, bitrate: 4500 },
    { index: 2, codec: 'ac3', channels: 6, bitrate: 640 },
  ],
};

describe('planPlayback', () => {
  it('sends the file as it is when the client plays it and the connection is enough', () => {
    expect(planPlayback(source)).toEqual({ mode: 'direct' });
    expect(planPlayback(source, { maxBitrate: 80000 })).toEqual({ mode: 'direct' });
  });

  it('only converts the audio when it is the one thing the client cannot play', () => {
    const plan = planPlayback(source, { audioCodecs: ['ac3', 'eac3'] }, 1);

    expect(plan).toEqual({
      mode: 'remux',
      audio: { index: 1, codec: 'eac3', channels: 6, bitrate: 640 },
    });
  });

  it('remuxes when dropping the lossless audio is enough for the connection', () => {
    expect(planPlayback(source, { maxBitrate: 57000, minimumMode: 'remux' }, 1).mode).toBe('remux');
  });

  it('keeps Dolby Digital tracks untouched', () => {
    expect(planPlayback(source, { minimumMode: 'remux' }, 2).audio?.codec).toBe('copy');
  });

  it('transcodes to fit the connection, limiting ultrawide films by their width', () => {
    const plan = planPlayback(source, { maxBitrate: 8000 }, 1);

    expect(plan.mode).toBe('transcode');
    expect(plan.video).toEqual({
      codec: 'h264',
      hdr: false,
      width: 1920,
      height: 800,
      bitrate: 7360,
    });
  });

  it('stays in 4K when the connection is only a bit short of the original', () => {
    const plan = planPlayback(source, { maxBitrate: 45000, hevcEncoder: '10bit' }, 1);

    expect(plan.video).toMatchObject({ width: 3840, height: 1600, hdr: true, bitrate: 44360 });
    expect(planBitrate(source, plan)).toBe(45000);
  });

  it('keeps HDR with HEVC when the server and the client can', () => {
    const target = (constraints: object) =>
      planPlayback(source, { minimumMode: 'transcode', ...constraints }).video;

    expect(target({ hevcEncoder: '10bit' })).toMatchObject({ codec: 'hevc', hdr: true });
    expect(target({ hevcEncoder: '10bit', hdr: false })).toMatchObject({ hdr: false });
    expect(target({ hevcEncoder: '8bit' })).toMatchObject({ codec: 'hevc', hdr: false });
    expect(target({ hevcEncoder: '10bit', videoCodecs: ['h264'] })).toMatchObject({
      codec: 'h264',
      hdr: false,
    });
  });

  it('converts the audio the receiver of the client cannot decode', () => {
    expect(planPlayback(source, { excludedAudioCodecs: ['truehd'] }, 1)).toMatchObject({
      mode: 'remux',
      audio: { codec: 'eac3' },
    });
    expect(planPlayback(source, { excludedAudioCodecs: ['truehd'] }, 2)).toEqual({
      mode: 'direct',
    });
    // A receiver with only Dolby Digital
    const plan = planPlayback(source, { excludedAudioCodecs: ['truehd', 'eac3'] }, 1);
    expect(plan.audio?.codec).toBe('ac3');
  });

  it('transcodes codecs the client cannot play or segments cannot carry', () => {
    expect(planPlayback(source, { videoCodecs: ['h264'] }).mode).toBe('transcode');
    const av1 = { ...source, video: { ...source.video, codec: 'av1' } };
    expect(planPlayback(av1, { minimumMode: 'remux' }).mode).toBe('transcode');
  });
});

describe('HLS segments', () => {
  it('cuts a remux only at keyframes', () => {
    expect(keyframeBoundaries([11.1, 3.7, 7.4, 14.8, 59.8], 60)).toEqual([0, 7.4, 14.8]);
  });

  it('lists every segment of the film from the start', () => {
    const playlist = buildPlaylist(fixedBoundaries(20), 20);

    expect(playlist).toContain('#EXT-X-TARGETDURATION:6');
    expect(playlist).toContain('#EXTINF:2.000,\n3.ts');
    expect(playlist.trim().endsWith('#EXT-X-ENDLIST')).toBe(true);
  });

  it('resumes a remux exactly at the keyframe of the segment', () => {
    const args = buildHlsArguments({
      input: 'film.mkv',
      outputDir: 'out',
      source,
      plan: planPlayback(source, { minimumMode: 'remux' }, 1),
      boundaries: [0, 7.4, 14.8, 22.2],
      startSegment: 2,
      preset: 'veryfast',
      bufferSeconds: 0,
      toneMapping: true,
    });
    const value = (flag: string) => args[args.indexOf(flag) + 1];

    expect(value('-ss')).toBe('15.000');
    expect(value('-c:v')).toBe('copy');
    expect(value('-segment_times')).toBe('7.400');
    expect(value('-segment_start_number')).toBe('2');
    expect(args).not.toContain('-readrate');
  });
});

describe('parseSource', () => {
  it('ignores covers and estimates the video bitrate from the rest', () => {
    const parsed = parseSource({
      format: { duration: '10', bit_rate: '5000000' },
      streams: [
        { index: 0, codec_type: 'video', codec_name: 'mjpeg', disposition: { attached_pic: 1 } },
        { index: 1, codec_type: 'video', codec_name: 'h264', width: 1920, height: 1080 },
        { index: 2, codec_type: 'audio', codec_name: 'aac', channels: 2, bit_rate: '200000' },
      ],
    });

    expect(parsed.video).toMatchObject({ codec: 'h264', bitrate: 4800, hdr: false });
  });
});
