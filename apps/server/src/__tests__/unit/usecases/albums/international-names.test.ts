import {
  isOtherVersion,
  isSuspectTitle,
} from '@/api/v1/albums/application/services/internationalNames';

describe('international names', () => {
  it('tells a song from its instrumental, cover or live version', () => {
    expect(isOtherVersion('ブルーバード', 'Blue Bird (Instrumental)')).toBe(true);
    expect(isOtherVersion('ソラリオデイズ', 'Sorario Days (shokotan self cover)')).toBe(true);
    expect(isOtherVersion('Song (Live)', 'Song - Live')).toBe(false);
    expect(isOtherVersion('ブルーバード', 'Blue Bird')).toBe(false);
  });

  it('accepts the version when the song of the library is that version', () => {
    expect(isOtherVersion('ブルーバード (Instrumental)', 'Blue Bird (Instrumental)')).toBe(false);
    expect(isOtherVersion('ブルーバード (オフボーカル)', 'Blue Bird (Off Vocal)')).toBe(false);
  });

  it('suspects titles in latin letters that name a version', () => {
    expect(isSuspectTitle('Blue Bird (Instrumental)')).toBe(true);
    expect(isSuspectTitle('Blue Bird')).toBe(false);
    expect(isSuspectTitle('ブルーバード (Instrumental)')).toBe(false);
  });
});
