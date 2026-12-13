import { matchMusicVideos } from '@/api/v1/shared/infrastructure/services/musicVideoMatch';

const extra = (title: string, type = 'video') => ({ title, type, src: `${title}-${type}.mkv` });
const match = (songs: string[], extras: ReturnType<typeof extra>[]) =>
  Object.fromEntries(
    matchMusicVideos(
      songs.map((title) => ({ id: title, title })),
      extras,
    ).map((video) => [video.songId, video.src]),
  );

describe('matchMusicVideos', () => {
  it('ignores case, accents, punctuation and featured artists', () => {
    expect(match(["Canción de Cuna (feat. Alguien)", "Don’t Stop?"], [
      extra('cancion de cuna'),
      extra('Dont Stop'),
    ])).toEqual({
      'Canción de Cuna (feat. Alguien)': 'cancion de cuna-video.mkv',
      'Don’t Stop?': 'Dont Stop-video.mkv',
    });
  });

  it('finds the title inside a longer name, only as whole words', () => {
    expect(match(['Run'], [extra('Running')])).toEqual({});
    expect(match(['Run'], [extra('Run (Official Video)')])).toEqual({
      Run: 'Run (Official Video)-video.mkv',
    });
    expect(match(['紅蓮華'], [extra('紅蓮華MV')])).toEqual({ 紅蓮華: '紅蓮華MV-video.mkv' });
  });

  it('keeps a video named after another song for that one', () => {
    expect(match(['Love', 'Love Story'], [extra('Love Story')])).toEqual({
      'Love Story': 'Love Story-video.mkv',
    });
  });

  it('prefers the exact title, then a video over a lyrics video', () => {
    const extras = [extra('Halo Live Version'), extra('Halo', 'lyrics'), extra('Halo')];

    expect(match(['Halo'], extras)).toEqual({ Halo: 'Halo-video.mkv' });
    expect(match(['Halo'], extras.slice(0, 2))).toEqual({ Halo: 'Halo-lyrics.mkv' });
  });

  it('leaves out other kinds of extra and titles with no words', () => {
    expect(match(['Halo', '???'], [extra('Halo', 'concert'), extra('Anything')])).toEqual({});
  });
});
