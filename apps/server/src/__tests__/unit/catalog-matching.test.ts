import { PriorityTaskQueue } from '@/api/v1/catalog/application/services/PriorityTaskQueue';
import {
  pickBestSource,
  rankCandidates,
  type SourceCandidate,
} from '@/api/v1/catalog/application/services/SourceMatching';
import { artistKey, titleKey } from '@/api/v1/catalog/application/services/TitleMatching';
import { safeFileName } from '@/api/v1/catalog/infrastructure/services/LibraryImportService';

jest.mock('@/api/v1/shared/infrastructure/adapters/di/container', () => ({
  useCases: {},
  librariesRepo: {},
  notificationService: {},
  fileSystemService: { getExternalPath: jest.fn().mockReturnValue('/test') },
}));

const candidate = (overrides: Partial<SourceCandidate>): SourceCandidate => ({
  videoId: 'abcdefghijk',
  title: '',
  channel: '',
  duration: 159,
  views: 1_000_000,
  verified: false,
  ...overrides,
});

describe('YouTube source matching', () => {
  const query = { title: 'DESPECHÁ', artists: ['ROSALÍA'], duration: 157 };

  it('prefers the official audio of the artist with the same duration', () => {
    const ranked = rankCandidates(query, [
      candidate({
        videoId: 'video000001',
        title: 'ROSALÍA - DESPECHÁ (Official Video)',
        channel: 'ROSALÍA',
        duration: 159,
      }),
      candidate({
        videoId: 'audio000001',
        title: 'ROSALÍA - DESPECHÁ (Official Audio)',
        channel: 'ROSALÍA',
        duration: 159,
        verified: true,
      }),
      candidate({
        videoId: 'lyrics00001',
        title: 'ROSALÍA - DESPECHA (Letra/Lyrics)',
        channel: 'Lyrics Channel',
        duration: 159,
      }),
    ]);
    expect(ranked[0].candidate.videoId).toBe('audio000001');
  });

  it('rejects live versions, covers and remixes unless the song is one', () => {
    const best = pickBestSource(query, [
      candidate({
        videoId: 'live0000001',
        title: 'ROSALÍA - DESPECHÁ (Live at the NRJ Music Awards 2022)',
        channel: 'NRJ',
        duration: 158,
      }),
      candidate({
        videoId: 'cover000001',
        title: 'DESPECHÁ - Rosalía (Piano Cover)',
        channel: 'Pianist',
        duration: 157,
      }),
    ]);
    expect(best).toBeNull();

    const remix = pickBestSource(
      { title: 'Despechá (Remix)', artists: ['ROSALÍA'], duration: 200 },
      [candidate({ title: 'ROSALÍA - Despechá Remix', channel: 'ROSALÍA', duration: 200 })],
    );
    expect(remix).not.toBeNull();
  });

  it('rejects results much longer or shorter than the song', () => {
    expect(
      pickBestSource(query, [
        candidate({ title: 'ROSALÍA - DESPECHÁ', channel: 'ROSALÍA', duration: 285 }),
      ]),
    ).toBeNull();
  });

  it('trusts the auto-generated "Topic" channels', () => {
    const best = pickBestSource({ title: 'One More Time', artists: ['Daft Punk'], duration: 320 }, [
      candidate({
        videoId: 'topic000001',
        title: 'One More Time',
        channel: 'Daft Punk - Topic',
        duration: 321,
      }),
    ]);
    expect(best?.candidate.videoId).toBe('topic000001');
  });
});

describe('title matching', () => {
  it('ignores accents, case and featuring / remaster decorations', () => {
    expect(titleKey('DESPECHÁ')).toBe(titleKey('Despecha'));
    expect(titleKey('Song (feat. Someone)')).toBe(titleKey('Song'));
    expect(titleKey('Song - Remastered 2011')).toBe(titleKey('Song'));
    expect(titleKey('Song [Remastered]')).toBe(titleKey('song'));
    expect(artistKey('The Beatles')).toBe(artistKey('Beatles'));
    expect(artistKey('ROSALÍA')).toBe('rosalia');
  });
});

describe('safeFileName', () => {
  it('removes characters that are not valid in file names', () => {
    expect(safeFileName('AC/DC - Back In Black?')).toBe('ACDC - Back In Black');
    expect(safeFileName('Album: Part 1 <Deluxe>.')).toBe('Album Part 1 Deluxe');
    expect(safeFileName('   ')).toBe('Unknown');
    expect(safeFileName('x'.repeat(300))).toHaveLength(120);
  });
});

describe('PriorityTaskQueue', () => {
  const deferred = () => {
    let release: () => void = () => {};
    const promise = new Promise<void>((resolve) => {
      release = resolve;
    });
    return { promise, release: () => release() };
  };

  const setup = () => {
    const queue = new PriorityTaskQueue(1);
    const order: string[] = [];
    const blocker = deferred();
    const task = (name: string) => async () => {
      order.push(name);
    };
    const first = queue.run(2, async () => {
      await blocker.promise;
      order.push('first');
    });
    return { queue, order, blocker, task, first };
  };

  it('keeps background tasks within the concurrency limit, the most urgent first', async () => {
    const { queue, order, blocker, task, first } = setup();
    const library = queue.run(2, task('library'));
    const prefetch = queue.run(1, task('prefetch'));

    blocker.release();
    await Promise.all([first, library, prefetch]);
    expect(order).toEqual(['first', 'prefetch', 'library']);
  });

  it('does not make playback wait for a running background task', async () => {
    const { queue, order, blocker, task, first } = setup();
    await queue.run(0, task('play'));
    expect(order).toEqual(['play']);

    blocker.release();
    await first;
  });

  it('starts a waiting task at once when it is promoted to playback', async () => {
    const { queue, order, blocker, task, first } = setup();
    const prefetch = queue.run(1, task('prefetch'), 'song');
    queue.promote('song', 0);
    await prefetch;
    expect(order).toEqual(['prefetch']);

    blocker.release();
    await first;
  });
});
