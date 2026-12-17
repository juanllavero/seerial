import { musicVideoGainDb } from '@/api/v1/shared/infrastructure/services/musicVideoGain';

const song = (title: string, volumeGainDb: number | null, extra = {}) => ({
  id: title,
  title,
  volumeGainDb,
  ...extra,
});

describe('musicVideoGainDb', () => {
  const songs = [song('Sakura', -9.5), song('Time', -4), song('Time Is Running Out', -12)];

  it.each(['video', 'lyrics'])('gives a %s the gain of its song', (type) => {
    expect(musicVideoGainDb({ title: 'Sakura', type }, songs)).toBe(-9.5);
  });

  it.each(['live', 'concert', 'interview'])('leaves a %s as it is', (type) => {
    expect(musicVideoGainDb({ title: 'Sakura', type }, songs)).toBeNull();
  });

  it('leaves a video without a song as it is', () => {
    expect(musicVideoGainDb({ title: 'Something else', type: 'video' }, songs)).toBeNull();
  });

  it('takes the song with the closest title', () => {
    expect(musicVideoGainDb({ title: 'Time Is Running Out Official', type: 'video' }, songs)).toBe(
      -12,
    );
    expect(musicVideoGainDb({ title: 'Time', type: 'video' }, songs)).toBe(-4);
  });

  it('uses the Atmos match of a song with an Atmos version', () => {
    const matched = song('Sakura', null, { atmosFileSrc: 'a.m4a', atmosMatchGainDb: -6 });
    expect(musicVideoGainDb({ title: 'Sakura', type: 'video' }, [matched])).toBe(-6);
  });

  it('leaves the video of a song that is itself Atmos as it is', () => {
    const atmos = song('Sakura', null, { hasDolbyAtmos: true });
    expect(musicVideoGainDb({ title: 'Sakura', type: 'video' }, [atmos])).toBeNull();
  });
});
