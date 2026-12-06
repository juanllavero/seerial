import {
  API,
  apiClient,
  unwrapApiPayload,
  useGetLibrary,
  useSetEpisodeWatchState,
  useUpdateVideoMediaInfo,
} from '@seerial/api';
import type {
  DetailsData,
  Episode,
  LibraryType,
  Season,
  Series,
  TrackPreferences,
  Video,
} from '@seerial/domain';
import { formatDate, formatTimeForView, getAudioTrack, getSubtitleTrack } from '@seerial/domain';
import { useLocalStorage } from '@seerial/hooks';
import { useServerStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { t } from 'i18next';
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import EpisodesList, {
  MAX_SKELETON_COUNT,
} from '@/features/details/series/components/episodes-list';
import SeasonSelector from '@/features/details/series/components/season-selector';
import { useSeriesDetailsFocusStore } from '@/features/details/series/stores/series-details-focus.store';
import { seriesActions } from '@/features/downloads/actions';
import { videoKey } from '@/features/downloads/types';
import DetailsBackgroundLayers from '@/shared/components/details/details-background-layers';
import DetailsBackgroundPlayback from '@/shared/components/details/details-background-playback';
import DetailsInfo from '@/shared/components/details/details-info';
import DetailsOptionsMenu from '@/shared/components/details/details-options-menu';
import Page from '@/shared/components/page';
import { formatAudioSummary, formatSubtitleSummary } from '@/shared/utils/track-labels';
import { getWatchProgress } from '@/shared/utils/watch-progress';
import DetailsWithRelatedContent from '../shared/details-with-related-content';

interface SeriesDetailsProps {
  series: Series | undefined;
  isLoading: boolean;
  details: DetailsData | undefined;
  numberOfItems: number | undefined;
  currentSeasonNumber: number | undefined;
  focusedEpisodeId?: string;
  collectionId?: string;
  libraryType?: LibraryType;
}

function getInitialSeason(
  series: Series | undefined,
  currentSeasonNumber: number | undefined,
  focusedEpisodeId: string | undefined,
): Season | null {
  if (!series?.seasons?.length) {
    return null;
  }

  // The season that holds the requested episode wins over its number, which may not match
  const seasonByEpisode = focusedEpisodeId
    ? series.seasons.find((season) =>
        season.episodes.some((episode) => episode.id === focusedEpisodeId),
      )
    : null;
  if (seasonByEpisode) return seasonByEpisode;

  const seasonByNumber = currentSeasonNumber
    ? series.seasons.find((season) => season.seasonNumber === currentSeasonNumber)
    : null;

  // Specials (season 0) only when the series has nothing else
  const sortedSeasons = series.seasons.toSorted((a, b) => a.seasonNumber - b.seasonNumber);
  const firstSeason = sortedSeasons.find((season) => season.seasonNumber > 0) ?? sortedSeasons[0];
  return seasonByNumber ?? firstSeason ?? null;
}

/**
 * Season to show for this history entry: the one the user chose in it, the one of the episode the
 * player went on to, or the one the navigation asked for.
 */
function resolveSeasonToSelect(
  series: Series | undefined,
  navigationKey: string,
  currentSeasonNumber: number | undefined,
  focusedEpisodeId: string | undefined,
): Season | null {
  const store = useSeriesDetailsFocusStore.getState();
  // The player went on to other episodes: show the last one played, whatever the season
  const playedEpisode = series ? store.consumePlayedEpisode(series.id) : null;
  if (playedEpisode) {
    store.setSeasonForNavigation(navigationKey, playedEpisode.seasonId);
    store.setLastFocusedEpisodeForSeason(playedEpisode.seasonId, playedEpisode.episodeId);
  }

  const chosenSeasonId = useSeriesDetailsFocusStore.getState().seasonByNavigation[navigationKey];
  return (
    series?.seasons?.find((season) => season.id === chosenSeasonId) ??
    getInitialSeason(series, currentSeasonNumber, focusedEpisodeId)
  );
}

function getSeasonEpisodeState(
  selectedSeason: Season | null,
  getLastFocusedEpisodeForSeason: (seasonId: string) => string | undefined,
  focusedEpisodeId?: string,
): { selectedEpisode: Episode | null; isRestoringEpisodeFocus: boolean } {
  if (!selectedSeason) {
    return { selectedEpisode: null, isRestoringEpisodeFocus: false };
  }

  const sortedEpisodes = selectedSeason.episodes.toSorted(
    (a, b) => a.episodeNumber - b.episodeNumber,
  );

  if (sortedEpisodes.length === 0) {
    return { selectedEpisode: null, isRestoringEpisodeFocus: false };
  }

  const explicitFocusedEpisode = focusedEpisodeId
    ? sortedEpisodes.find((episode) => episode.id === focusedEpisodeId)
    : null;

  if (explicitFocusedEpisode) {
    return { selectedEpisode: explicitFocusedEpisode, isRestoringEpisodeFocus: true };
  }

  const restoredEpisodeId = getLastFocusedEpisodeForSeason(selectedSeason.id);
  const restoredEpisode = restoredEpisodeId
    ? sortedEpisodes.find((episode) => episode.id === restoredEpisodeId)
    : null;

  if (restoredEpisode) {
    return { selectedEpisode: restoredEpisode, isRestoringEpisodeFocus: true };
  }

  return { selectedEpisode: sortedEpisodes[0], isRestoringEpisodeFocus: true };
}

interface SeriesSelectionState {
  selectedSeason: Season | null;
  selectedEpisode: Episode | null;
  isRestoringEpisodeFocus: boolean;
}

type SeriesSelectionAction =
  | { type: 'set-season'; season: Season | null }
  | {
      type: 'set-episode-state';
      selectedEpisode: Episode | null;
      isRestoringEpisodeFocus: boolean;
    }
  | { type: 'select-episode'; episode: Episode };

function seriesSelectionReducer(
  state: SeriesSelectionState,
  action: SeriesSelectionAction,
): SeriesSelectionState {
  switch (action.type) {
    case 'set-season':
      return {
        ...state,
        selectedSeason: action.season,
      };
    case 'set-episode-state':
      return {
        ...state,
        selectedEpisode: action.selectedEpisode,
        isRestoringEpisodeFocus: action.isRestoringEpisodeFocus,
      };
    case 'select-episode':
      return {
        ...state,
        selectedEpisode: action.episode,
        isRestoringEpisodeFocus: false,
      };
    default:
      return state;
  }
}

function buildDetailsInfoItems(selectedEpisode: Episode | null, seriesYear: string | undefined) {
  const seasonEpisodeLabel = selectedEpisode
    ? `${t('seasonLetter')}${selectedEpisode.seasonNumber}${t('episodeLetter')}${selectedEpisode.episodeNumber}`
    : '';

  return [
    seasonEpisodeLabel,
    formatDate(selectedEpisode ? String(selectedEpisode.year) : (seriesYear ?? '')),
    selectedEpisode ? formatTimeForView(selectedEpisode.video.runtime ?? 0) : '',
  ].filter(Boolean);
}

/** Preferences of the series, or the ones of its library when it has none of its own. */
function getTrackPreferences(
  series: Series | undefined,
  library: TrackPreferences | undefined,
): TrackPreferences {
  return {
    preferAudioLan: series?.preferAudioLan || library?.preferAudioLan || '',
    preferSubLan: series?.preferSubLan || library?.preferSubLan || '',
    subsMode: series?.subsMode || library?.subsMode || 'autoSubs',
  };
}

function getEpisodeAudioInfo(
  selectedEpisode: Episode | null,
  preferences: TrackPreferences,
  appLanguage: string,
): string | undefined {
  if (!selectedEpisode) {
    return undefined;
  }

  const track = getAudioTrack(preferences.preferAudioLan ?? '', selectedEpisode.video);
  return track ? formatAudioSummary(track, appLanguage) : undefined;
}

function getEpisodeSubtitleInfo(
  selectedEpisode: Episode | null,
  preferences: TrackPreferences,
  appLanguage: string,
): string | undefined {
  if (!selectedEpisode) {
    return undefined;
  }

  const track = getSubtitleTrack(
    preferences.preferSubLan ?? '',
    preferences.subsMode ?? 'autoSubs',
    selectedEpisode.video,
    appLanguage,
    preferences.preferAudioLan,
  );
  if (typeof track === 'string') return t('none');
  return track ? formatSubtitleSummary(track, appLanguage, t('forcedTrack')) : undefined;
}

function SeriesDetails({
  series,
  isLoading,
  details,
  numberOfItems,
  currentSeasonNumber,
  focusedEpisodeId,
  collectionId,
  libraryType,
}: SeriesDetailsProps) {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { currentUser } = useServerStore(
    (state) => ({
      currentUser: state.currentUser,
    }),
    shallow,
  );
  const [selectionState, dispatchSelection] = useReducer(seriesSelectionReducer, {
    selectedSeason: null,
    selectedEpisode: null,
    isRestoringEpisodeFocus: true,
  });
  const { selectedSeason, selectedEpisode, isRestoringEpisodeFocus } = selectionState;
  const [resolvedVideoData, setResolvedVideoData] = useState<Map<string, Video>>(new Map());
  const [isBackgroundVideoVisible, setIsBackgroundVideoVisible] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [moreInfoRequest, setMoreInfoRequest] = useState(0);
  const prevSelectedSeasonIdRef = useRef<string | null>(null);
  const isMarkingWatchedRef = useRef(false);
  const [hideUnwatchedThumbnails, setHideUnwatchedThumbnails] = useLocalStorage<boolean>(
    `hide-thumbnails-${series?.id ?? ''}`,
    false,
  );
  // The season on screen wins: the cached details only cover the wait for the series
  const backgroundImageSrc =
    selectedSeason?.backgroundSrc || details?.backgroundSrc || series?.coverSrc;

  const { key: navigationKey } = useLocation();
  const setSeasonForNavigation = useSeriesDetailsFocusStore(
    (state) => state.setSeasonForNavigation,
  );
  const getLastFocusedEpisodeForSeason = useSeriesDetailsFocusStore(
    (state) => state.getLastFocusedEpisodeForSeason,
  );
  const setLastFocusedEpisodeForSeason = useSeriesDetailsFocusStore(
    (state) => state.setLastFocusedEpisodeForSeason,
  );
  const { mutateAsync: setEpisodeWatchState } = useSetEpisodeWatchState<
    unknown,
    { state: boolean }
  >(selectedEpisode?.id ?? '');
  const { mutateAsync: updateMediaInfo } = useUpdateVideoMediaInfo(selectedEpisode?.video.id ?? '');

  useEffect(() => {
    const video = selectedEpisode?.video;
    if (!video?.id || (video.audioTracks && video.audioTracks.length > 0)) return;
    if (resolvedVideoData.has(video.id)) return;

    const videoId = video.id;
    updateMediaInfo()
      .then(() => apiClient.get(API.videos.get(videoId)))
      .then((response) => {
        const updatedVideo = unwrapApiPayload<Video>(response.data);
        setResolvedVideoData((prev) => new Map(prev).set(videoId, updatedVideo));
      })
      .catch(() => {});
  }, [selectedEpisode, resolvedVideoData, updateMediaInfo]);

  useEffect(() => {
    const seasonToSelect = resolveSeasonToSelect(
      series,
      navigationKey,
      currentSeasonNumber,
      focusedEpisodeId,
    );
    dispatchSelection({ type: 'set-season', season: seasonToSelect });
  }, [series, currentSeasonNumber, focusedEpisodeId, navigationKey]);

  useEffect(() => {
    const store = useSeriesDetailsFocusStore.getState();
    const isApplied = store.appliedEpisodeNavigations[navigationKey];
    const nextState = getSeasonEpisodeState(
      selectedSeason,
      getLastFocusedEpisodeForSeason,
      isApplied ? undefined : focusedEpisodeId,
    );
    // The requested episode becomes the last focused one, and from then on the user's moves win
    if (!isApplied && focusedEpisodeId && nextState.selectedEpisode?.id === focusedEpisodeId) {
      store.setLastFocusedEpisodeForSeason(selectedSeason?.id ?? '', focusedEpisodeId);
      store.markEpisodeNavigationApplied(navigationKey);
    }
    const seasonId = selectedSeason?.id ?? null;
    const seasonChanged = prevSelectedSeasonIdRef.current !== seasonId;
    prevSelectedSeasonIdRef.current = seasonId;
    dispatchSelection({
      type: 'set-episode-state',
      selectedEpisode: nextState.selectedEpisode,
      isRestoringEpisodeFocus: seasonChanged ? nextState.isRestoringEpisodeFocus : false,
    });
  }, [selectedSeason, getLastFocusedEpisodeForSeason, focusedEpisodeId, navigationKey]);

  const handleSelectEpisode = useCallback(
    (episode: Episode) => {
      dispatchSelection({ type: 'select-episode', episode });

      if (selectedSeason) {
        setLastFocusedEpisodeForSeason(selectedSeason.id, episode.id);
      }
    },
    [selectedSeason, setLastFocusedEpisodeForSeason],
  );

  const handlePlay = useCallback(() => {
    if (selectedEpisode) {
      navigate(`/video-player/${selectedEpisode.video.id}`);
    }
  }, [selectedEpisode, navigate]);

  const handlePlayFromStart = useCallback(() => {
    if (selectedEpisode) {
      navigate(`/video-player/${selectedEpisode.video.id}`, { state: { fromStart: true } });
    }
  }, [selectedEpisode, navigate]);

  const isWatched =
    useMemo(() => {
      return (
        selectedEpisode?.video?.watchLists?.some(
          (watchList) => watchList.userId === currentUser?.id && watchList.watched,
        ) ?? false
      );
    }, [selectedEpisode, currentUser]) ?? false;

  const isWatchedRef = useRef(isWatched);
  isWatchedRef.current = isWatched;

  const detailsInfoItems = useMemo(
    () => buildDetailsInfoItems(selectedEpisode, series?.year),
    [selectedEpisode, series?.year],
  );

  const episodeForTrackInfo = useMemo(() => {
    if (!selectedEpisode) return null;
    const resolved = resolvedVideoData.get(selectedEpisode.video.id);
    return resolved ? { ...selectedEpisode, video: resolved } : selectedEpisode;
  }, [selectedEpisode, resolvedVideoData]);

  const { data: library } = useGetLibrary(series?.libraryId ?? '', {
    enabled: !!series?.libraryId,
  });
  const trackPreferences = useMemo(() => getTrackPreferences(series, library), [series, library]);

  const episodeAudioInfo = useMemo(
    () => getEpisodeAudioInfo(episodeForTrackInfo, trackPreferences, i18n.language),
    [episodeForTrackInfo, trackPreferences, i18n.language],
  );
  const episodeSubtitleInfo = useMemo(
    () => getEpisodeSubtitleInfo(episodeForTrackInfo, trackPreferences, i18n.language),
    [episodeForTrackInfo, trackPreferences, i18n.language],
  );

  const handleMarkWatched = useCallback(async () => {
    if (!series || !selectedEpisode || isMarkingWatchedRef.current) {
      return;
    }

    isMarkingWatchedRef.current = true;
    try {
      await setEpisodeWatchState({ state: !isWatchedRef.current });
      await queryClient.invalidateQueries({
        queryKey: ['series', 'get', series.id],
      });
      await queryClient.invalidateQueries({ queryKey: ['libraries'] });
    } finally {
      isMarkingWatchedRef.current = false;
    }
  }, [queryClient, selectedEpisode, series, setEpisodeWatchState]);

  // The server marks the whole series when it is its last season
  const markSeasonWatched = useCallback(async () => {
    if (selectedSeason) {
      await apiClient.post(API.seasons.setWatchState(selectedSeason.id), { watched: true });
    }
  }, [selectedSeason]);

  const markSeriesWatched = useCallback(async () => {
    if (series) await apiClient.post(API.series.setWatchState(series.id), { watched: true });
  }, [series]);

  const refreshAfterMarking = useCallback(
    async (mark: () => Promise<void>) => {
      try {
        await mark();
      } finally {
        queryClient.removeQueries({ queryKey: ['videos', 'get'] });
        await queryClient.invalidateQueries({ queryKey: ['series'] });
        await queryClient.invalidateQueries({ queryKey: ['continueWatching'] });
        await queryClient.invalidateQueries({ queryKey: ['libraries'] });
      }
    },
    [queryClient],
  );

  const handleToggleHideThumbnails = useCallback(() => {
    setHideUnwatchedThumbnails((prev) => !prev);
  }, [setHideUnwatchedThumbnails]);

  const episodeProgress = getWatchProgress(selectedEpisode?.video, currentUser?.id);

  if (!isLoading && !series) return <span>Series not found</span>;

  return (
    <DetailsWithRelatedContent
      collectionId={collectionId}
      currentItemId={series?.id}
      currentItemType="series"
      libraryType={libraryType}
      background={
        <>
          {!!series?.id && (
            <DetailsBackgroundPlayback
              audioLocalIds={[selectedSeason?.id, series.id]}
              videoLocalIds={[selectedSeason?.id, series.id]}
              onVideoVisibilityChange={setIsBackgroundVideoVisible}
            />
          )}
          <DetailsBackgroundLayers
            imageSrc={backgroundImageSrc}
            isHidden={isBackgroundVideoVisible}
          />
        </>
      }
    >
      <Page justify="end" padding={'0'} fullScreen>
        <DetailsInfo
          details={details}
          behaviorOptions={{
            disableInitialFocus: true,
          }}
          subtitle={selectedEpisode?.name}
          isExpandedImageLandscape={true}
          expandedTitle={selectedEpisode?.name ?? details?.title}
          expandedImageSrc={selectedEpisode?.video.imgSrc ?? selectedSeason?.backgroundSrc}
          cast={series?.cast}
          video={episodeForTrackInfo?.video}
          downloadKeys={
            selectedEpisode?.video?.id ? [videoKey(selectedEpisode.video.id)] : undefined
          }
          credits={[
            { labelKey: 'directedBy', names: selectedEpisode?.directedBy },
            { labelKey: 'writtenBy', names: selectedEpisode?.writtenBy },
            { labelKey: 'musicBy', names: series?.musicComposer },
            { labelKey: 'studios', names: series?.productionStudios },
            { labelKey: 'createdBy', names: series?.creator },
          ]}
          onDescriptionExpandedChange={setIsDescriptionExpanded}
          infoItems={detailsInfoItems}
          durationInfo={episodeProgress?.duration}
          timeWatchedInfo={episodeProgress?.timeWatched}
          videoInfo={episodeForTrackInfo?.video.videoTracks?.[0]?.displayTitle}
          audioInfo={episodeAudioInfo}
          subtitleInfo={episodeSubtitleInfo}
          handlePlay={handlePlay}
          handlePlayFromStart={handlePlayFromStart}
          handleMarkWatched={handleMarkWatched}
          handleToggleHideThumbnails={handleToggleHideThumbnails}
          moreInfoRequest={moreInfoRequest}
          handleMoreOptions={() => setIsOptionsOpen(true)}
          displayOptions={{
            isWatched,
            hideUnwatchedThumbnails,
          }}
          customDescription={selectedEpisode?.overview}
        />
        {!isDescriptionExpanded && (
          <>
            <EpisodesList
              selectedSeason={selectedSeason}
              selectedEpisode={selectedEpisode}
              selectEpisode={handleSelectEpisode}
              isRestoringFocus={isRestoringEpisodeFocus}
              isLoading={isLoading || !selectedSeason}
              skeletonCount={numberOfItems ?? MAX_SKELETON_COUNT}
              hideUnwatchedThumbnails={hideUnwatchedThumbnails}
              seasonBackgroundSrc={selectedSeason?.backgroundSrc}
            />
            <SeasonSelector
              seasons={series?.seasons ?? []}
              onSelectSeason={(season) => {
                setSeasonForNavigation(navigationKey, season.id);
                dispatchSelection({ type: 'set-season', season });
              }}
              selectedSeasonId={selectedSeason?.id}
            />
          </>
        )}
      </Page>
      {isOptionsOpen && (
        <DetailsOptionsMenu
          title={selectedEpisode?.name}
          video={episodeForTrackInfo?.video}
          preferences={{
            preferAudioLan: trackPreferences.preferAudioLan ?? '',
            preferSubLan: trackPreferences.preferSubLan ?? '',
            subsMode: trackPreferences.subsMode ?? 'autoSubs',
          }}
          actions={[
            {
              label: t('markSeasonWatched'),
              run: () => refreshAfterMarking(markSeasonWatched),
            },
            {
              label: t('markSeriesWatched'),
              run: () => refreshAfterMarking(markSeriesWatched),
            },
            ...seriesActions(series, selectedSeason ?? undefined, selectedEpisode ?? undefined).map(
              ({ label, run }) => ({ label, run: async () => run() }),
            ),
          ]}
          onShowMoreInfo={() => setMoreInfoRequest((request) => request + 1)}
          onVideoChange={(video) =>
            setResolvedVideoData((prev) => new Map(prev).set(video.id, video))
          }
          onClose={() => setIsOptionsOpen(false)}
        />
      )}
    </DetailsWithRelatedContent>
  );
}

export default memo(SeriesDetails);
