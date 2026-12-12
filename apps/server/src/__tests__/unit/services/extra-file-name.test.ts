import { parseExtraFileName } from '@/api/v1/shared/infrastructure/services/extraFileName';

describe('parseExtraFileName', () => {
  it.each([
    ['Usseewa', { title: 'Usseewa' }],
    ['Usseewa - THE FIRST TAKE', { title: 'Usseewa', subtitle: 'THE FIRST TAKE' }],
    ['Ado - Usseewa - THE FIRST TAKE', { title: 'Usseewa', subtitle: 'THE FIRST TAKE' }],
    ['Usseewa - Budokan (2025)', { title: 'Usseewa', subtitle: 'Budokan', year: 2025 }],
    ['Usseewa - Tour 2024', { title: 'Usseewa', subtitle: 'Tour 2024', year: 2024 }],
    ['Usseewa (2024)', { title: 'Usseewa', subtitle: '2024', year: 2024 }],
    ['Usseewa - (2024)', { title: 'Usseewa', subtitle: '2024', year: 2024 }],
    ['1999', { title: '1999' }],
    ['Summer 2000', { title: 'Summer 2000' }],
    ['Usseewa (2021) - Live', { title: 'Usseewa', subtitle: 'Live', year: 2021 }],
    ['Usseewa 1999 - Budokan (2025)', { title: 'Usseewa 1999', subtitle: 'Budokan', year: 2025 }],
    ['Usseewa - THE FIRST TAKE - (2020)', { title: 'Usseewa', subtitle: 'THE FIRST TAKE', year: 2020 }],
    ['Usseewa - 1920x1080', { title: 'Usseewa', subtitle: '1920x1080' }],
  ])('reads "%s"', (name, expected) => {
    expect(parseExtraFileName(name)).toEqual(expected);
  });
});
