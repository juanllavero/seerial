import { API, useCreate, useGet } from '@seerial/api';
import type { Season, Series } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useDataStore, useServerStore } from '@seerial/stores';
import { t } from 'i18next';
import { Pencil, ScanSearch, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { shallow } from 'zustand/shallow';
import { useDialogStore } from '@/features/management';
import {
  CastList,
  SeriesMyListButton as MyListButton,
  SeriesSeasonContent as SeasonContent,
  SeriesSeasonSelectable as SeasonSelectable,
} from '@/features/media-details';
import { useSettingsStore } from '@/features/settings';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { useBackgroundMedia } from '@/shared/layout/backgrounds/background-media-store';
import ExpandableText from '@/shared/ui/expandable-text';
import FlexBox from '@/shared/ui/flex-box';
import { MarkWatchedIcon, UnmarkWatchedIcon } from '@/shared/ui/icon-library';
import NotFound from '@/shared/ui/not-found';
import { Skeleton } from '@/shared/ui/skeleton';
import {
  DetailsAction,
  DetailsColumn,
  DetailsPoster,
  DetailsScore,
  DetailsTitle,
} from '../details-parts';

function SeasonPicker({ series, season }: { series?: Series; season?: Season }) {
  const selectSeason = useDataStore((state) => state.selectSeason);
  if (!series) return <Skeleton className="h-8 w-60" />;
  if (!season || !series.seasons || series.seasons.length < 2) return null;

  const seasons = series.seasons.toSorted((a, b) => a.seasonNumber - b.seasonNumber);
  return (
    <SeasonSelectable
      defaultValue={season.name}
      options={seasons.map((option, index) => ({ key: String(index), value: option.name }))}
      onValueChange={(key: string) => selectSeason(seasons[Number(key)]?.id ?? null)}
    />
  );
}

function SeriesInfo({ series, season }: { series?: Series; season?: Season }) {
  return (
    <FlexBox direction="column" gap={0.2}>
      <FlexBox gap={1.3} margin="0 0 0.3rem 0">
        <span id="date">
          {series ? (
            season && new Date(season.year).getFullYear()
          ) : (
            <Skeleton className="h-5 w-20" />
          )}
        </span>
      </FlexBox>
      <span id="genres">
        {series ? series.genres?.join(', ') : <Skeleton className="h-5 w-40" />}
      </span>
    </FlexBox>
  );
}

function SeriesActions({
  series,
  season,
  mutate,
}: {
  series?: Series;
  season?: Season;
  mutate: () => void;
}) {
  const user = useServerStore((state) => state.currentUser);
  const openDialog = useDialogStore((state) => state.openDialog);
  const isAdmin = useIsAdmin();
  const isMobile = useIsMobile();
  const { create } = useCreate<unknown>();
  if (!series) return null;

  const isWatched = season?.watchLists?.find((list) => list.userId === user?.id)?.watched ?? false;
  const toggleWatched = async () => {
    if (!season) return;
    await create(API.seasons.setWatchState(season.id), { watched: !isWatched });
    mutate();
  };

  return (
    <FlexBox gap={1} wrap="wrap">
      {!isMobile && (
        <>
          <DetailsAction
            title={isWatched ? t('markUnwatched') : t('markWatched')}
            onClick={toggleWatched}
          >
            {isWatched ? <UnmarkWatchedIcon /> : <MarkWatchedIcon />}
          </DetailsAction>
          <MyListButton seriesId={series.id} />
        </>
      )}
      {isAdmin && (
        <>
          <DetailsAction
            title={t('editButton')}
            onClick={() => season && openDialog('season', { id: season.id })}
          >
            <Pencil />
          </DetailsAction>
          <DetailsAction
            title={t('correctIdentification')}
            onClick={() => openDialog('identification', { seriesId: series.id })}
          >
            <ScanSearch />
          </DetailsAction>
          <DetailsAction
            title={t('deleteSeries')}
            onClick={() => openDialog('deleteSeries', { id: series.id })}
          >
            <Trash2 />
          </DetailsAction>
        </>
      )}
    </FlexBox>
  );
}

function SeriesDetailsPage() {
  const { seriesId } = useParams();
  const { selectedSeasonId, selectSeason, setCurrentBackground, currentBackground } = useDataStore(
    (state) => ({
      selectedSeasonId: state.selectedSeasonId,
      selectSeason: state.selectSeason,
      setCurrentBackground: state.setCurrentBackground,
      currentBackground: state.currentBackground,
    }),
    shallow,
  );
  const clientSettings = useSettingsStore((state) => state.clientSettings);

  // Get series data
  const { data, isLoading, error, mutate } = useGet<Series>(
    `${API.series.get(seriesId ?? '')}?include=all`,
  );
  const series = isLoading ? undefined : (data ?? undefined);

  // Get selected season data
  const season = data?.seasons?.find((s: Season) => s.id === selectedSeasonId);

  const isMobile = useIsMobile();

  // Waits for the season, so the theme of the series does not start before the one of the season
  useBackgroundMedia(season?.id, season ? seriesId : undefined);

  useEffect(() => {
    if (series && !season) {
      selectSeason(series.seasons?.[0]?.id ?? null);
    }
  }, [series, season, selectSeason]);

  // Set background image src
  useEffect(() => {
    if (season && season.backgroundSrc !== currentBackground) {
      setCurrentBackground(season.backgroundSrc);
    }
  }, [season, setCurrentBackground, currentBackground]);

  if (error) {
    return <NotFound />;
  }

  return (
    <FlexBox
      className="details-container"
      direction="column"
      gap={1}
      wrap="nowrap"
      padding={isMobile ? '3rem 0' : '2rem 3rem 5rem 3rem'}
      height={'100%'}
    >
      <FlexBox justify="start" align="start" gap={4}>
        {!isMobile && (
          <DetailsPoster item={series} show={(clientSettings.showPosters as boolean) ?? true} />
        )}

        <DetailsColumn>
          <DetailsTitle item={series} />
          <SeasonPicker series={series} season={season} />
          <SeriesInfo series={series} season={season} />
          <DetailsScore
            score={series?.score.toFixed(2)}
            logo="/svg/themoviedb.svg"
            alt="TheMovieDB logo"
          />
          <SeriesActions series={series} season={season} mutate={mutate} />
          <FlexBox>
            <span className="max-w-300 font-semibold">
              {series ? (
                <ExpandableText text={(season ?? series).overview} />
              ) : (
                <Skeleton className="h-30 w-90" />
              )}
            </span>
          </FlexBox>
        </DetailsColumn>
      </FlexBox>

      {series && season ? <SeasonContent /> : <Skeleton className="h-300 w-200" />}

      {series ? <CastList cast={series.cast ?? []} /> : <Skeleton className="h-100 w-200" />}
    </FlexBox>
  );
}

export default SeriesDetailsPage;
