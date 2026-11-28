import { useGetSeries } from '@seerial/api';
import { type DetailsData, type LibraryType, LibraryTypes, type Series } from '@seerial/domain';
import { memo } from 'react';
import { useLocation, useParams } from 'react-router';
import { SeriesDetails } from '@/features/details';

function SeriesDetailsPage() {
  const { seriesId } = useParams();
  const { state } = useLocation();
  const cachedDetails: DetailsData | undefined = state?.cachedDetails;
  const numberOfItems: number | undefined = state?.numberOfItems;
  const currentSeasonNumber: number | undefined = state?.currentSeasonNumber;
  const focusEpisodeId: string | undefined = state?.focusEpisodeId;
  // Entry points that do not know them (continue watching, search…) fall back to the item itself
  const libraryType = (state?.libraryType as LibraryType | undefined) ?? LibraryTypes.SHOWS;

  const { data: show, isLoading } = useGetSeries<Series>(seriesId ?? '', {
    enabled: !!seriesId,
    params: {
      include: 'all',
    },
  });

  const collectionId: string | undefined = state?.collectionId ?? show?.collectionId ?? undefined;

  return (
    <SeriesDetails
      series={show}
      isLoading={isLoading}
      details={cachedDetails}
      numberOfItems={numberOfItems}
      currentSeasonNumber={currentSeasonNumber}
      focusedEpisodeId={focusEpisodeId}
      collectionId={collectionId}
      libraryType={libraryType}
    />
  );
}

export default memo(SeriesDetailsPage);
