import { isSingleAlbum, pickExtraAlbum } from '@/api/v1/shared/infrastructure/services/extraAlbums';

describe('isSingleAlbum', () => {
  it('knows the singles by their title', () => {
    expect(isSingleAlbum('Charles - Single')).toBe(true);
    expect(isSingleAlbum('Zanmu')).toBe(false);
    expect(isSingleAlbum('Single Life')).toBe(false);
  });
});

describe('pickExtraAlbum', () => {
  it('has no album without candidates', () => {
    expect(pickExtraAlbum([])).toBeUndefined();
  });

  it('prefers a real album over a single, and the oldest one', () => {
    const album = pickExtraAlbum([
      { id: 'single', title: 'Show - Single', year: '2022' },
      { id: 'best', title: "Ado's Best Adobum", year: '2024' },
      { id: 'zanmu', title: 'Zanmu', year: '2023' },
    ]);
    expect(album).toEqual({
      albumId: 'zanmu',
      albumTitle: 'Zanmu',
      albumYear: '2023',
      albumIsSingle: false,
    });
  });

  it('falls back to the single when it is the only album', () => {
    expect(pickExtraAlbum([{ id: 'single', title: 'Charles - Single', year: '2023' }])).toEqual({
      albumId: 'single',
      albumTitle: 'Charles - Single',
      albumYear: '2023',
      albumIsSingle: true,
    });
  });

  it('never uses a live album', () => {
    expect(
      pickExtraAlbum([{ id: 'live', title: 'Tour (Live At Saitama, 2025)', year: '2025' }]),
    ).toBeUndefined();
  });

  it('keeps the order of the albums when the year does not tell them apart', () => {
    expect(
      pickExtraAlbum([
        { id: 'a', title: 'A' },
        { id: 'b', title: 'B' },
      ])?.albumId,
    ).toBe('a');
  });
});
