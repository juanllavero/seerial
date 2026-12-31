import { UpdateEpisodeGroupUseCase } from '@/api/v1/series/application/usecases/UpdateEpisodeGroupUseCase';
import { fetchEpisodeGroupWebNames } from '@/api/v1/shared/infrastructure/adapters/metadata/episodeGroupWebNames';
import { changeIdentificationShow } from '@/api/v1/shared/infrastructure/services/FileSearchService';

jest.mock('@/api/v1/shared/infrastructure/services/FileSearchService', () => ({
  changeIdentificationShow: jest.fn(async () => {}),
}));

const episodesGroup = {
  groups: [
    { id: 'aaa', order: 1, name: 'Androides' },
    { id: 'bbb', order: 2, name: 'Majin Buu' },
  ],
};

function createUseCase(seasons: { id: string; seasonNumber: number; name: string; nameLock: boolean }[]) {
  const seasonsRepo = {
    findSeasonsBySeriesId: jest.fn(async () => seasons),
    update: jest.fn(),
  };
  const metadataProvider = { getEpisodeGroup: jest.fn(async () => episodesGroup) };
  const useCase = new UpdateEpisodeGroupUseCase(
    {
      findById: jest.fn(async () => ({ themdbId: 1, episodeGroupId: 'group', libraryId: 'lib' })),
    } as never,
    seasonsRepo as never,
    { getById: jest.fn(async () => ({ language: 'es-ES' })) } as never,
    metadataProvider as never,
    { broadcast: jest.fn() } as never,
  );
  return { useCase, seasonsRepo, metadataProvider };
}

describe('UpdateEpisodeGroupUseCase', () => {
  beforeEach(() => jest.clearAllMocks());

  it('only renames the unlocked seasons when the group is the one of the series', async () => {
    const seasons = [
      { id: 's1', seasonNumber: 1, name: 'Saga Cyborgs', nameLock: false },
      { id: 's2', seasonNumber: 2, name: 'My name', nameLock: true },
    ];
    const { useCase, metadataProvider } = createUseCase(seasons);

    await useCase.execute('series', 1, 'group');

    expect(seasons.map((season) => season.name)).toEqual(['Androides', 'My name']);
    expect(metadataProvider.getEpisodeGroup).toHaveBeenCalledWith('group', {
      showId: 1,
      language: 'es-ES',
    });
    expect(changeIdentificationShow).not.toHaveBeenCalled();
  });

  it('analyzes the series again for another group, or when it has no seasons', async () => {
    await createUseCase([]).useCase.execute('series', 1, 'group');
    await createUseCase([]).useCase.execute('series', 1, 'another');

    expect(changeIdentificationShow).toHaveBeenCalledTimes(2);
  });
});

describe('fetchEpisodeGroupWebNames', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  afterAll(() => fetchMock.mockRestore());

  it('reads the names of the groups by id', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        '<h2><a href="/tv/1/episode_group/g/group/aaa?language=es-ES">C&#233;lula</a></h2>',
      ),
    );

    const names = await fetchEpisodeGroupWebNames(1, 'g', 'es-ES');

    expect([...names]).toEqual([['aaa', 'Célula']]);
  });

  it('gives no names when the page cannot be read, so the ones of the API are kept', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));

    expect((await fetchEpisodeGroupWebNames(1, 'g', 'es-ES')).size).toBe(0);
  });
});
