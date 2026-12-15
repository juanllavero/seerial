import {
  API,
  apiClient,
  unwrapApiPayload,
  useGetLibrary,
  useGetMovie,
  useSetMovieWatchState,
  useUpdateVideoMediaInfo,
} from '@seerial/api';
import {
  type DetailsData,
  formatTimeForView,
  getAudioTrack,
  getMediaFormatBadges,
  getSubtitleTrack,
  type Movie,
  needsMediaFormatAnalysis,
  type Video,
} from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import { goToPlayer } from '@/shared/transitions/screen-cover';
import {
  getRememberedMovieVideo,
  rememberMovieVideo,
  sortMovieVideos,
} from '@/shared/utils/movie-videos';
import { formatAudioSummary, formatSubtitleSummary } from '@/shared/utils/track-labels';
import { getWatchProgress } from '@/shared/utils/watch-progress';

/** The video to go on with: the one left halfway, or else the first not watched yet. */
function getCurrentVideo(videos: Video[], userId: string | undefined): Video | undefined {
  const watchState = (video: Video) => video.watchLists?.find((list) => list.userId === userId);
  const [inProgress] = videos
    .filter((video) => {
      const state = watchState(video);
      return !!state && !state.watched && state.timeWatched > 0;
    })
    .toSorted((a, b) => (watchState(b)?.timeWatched ?? 0) - (watchState(a)?.timeWatched ?? 0));

  return inProgress ?? videos.find((video) => !watchState(video)?.watched) ?? videos[0];
}

/**
 * Everything the details of a movie show and do: its data, the selected video, the audio and
 * subtitle that will play, the watch state and the options menu. Without an id it is all empty.
 */
export function useMovieModel(movieId: string | undefined, details: DetailsData | undefined) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useServerStore((state) => state.currentUser, shallow);

  const [focusedVideoId, setFocusedVideoId] = useState<string>();
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [resolvedVideoData, setResolvedVideoData] = useState<Map<string, Video>>(new Map());
  const [isBackgroundVideoVisible, setIsBackgroundVideoVisible] = useState(false);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [moreInfoRequest, setMoreInfoRequest] = useState(0);

  const { data: movie, isLoading } = useGetMovie<Movie>(movieId ?? '', { enabled: !!movieId });
  const videos = useMemo(() => sortMovieVideos(movie?.videos ?? []), [movie]);

  const selectedVideo = useMemo(() => {
    const findVideo = (id: string | undefined) => videos.find((video) => video.id === id);
    return (
      findVideo(focusedVideoId) ??
      findVideo(getRememberedMovieVideo(movie?.id ?? '')) ??
      getCurrentVideo(videos, currentUser?.id) ??
      null
    );
  }, [videos, focusedVideoId, movie?.id, currentUser?.id]);

  const selectVideo = useCallback(
    (videoId: string) => {
      if (movie?.id) rememberMovieVideo(movie.id, videoId);
      setFocusedVideoId(videoId);
    },
    [movie?.id],
  );

  const { mutateAsync: setMovieWatchState, isPending: isUpdatingWatchState } =
    useSetMovieWatchState<unknown, { watched: boolean }>(movie?.id ?? '');
  const { mutateAsync: updateMediaInfo } = useUpdateVideoMediaInfo(selectedVideo?.id ?? '');
  const { data: library } = useGetLibrary(movie?.libraryId ?? '', {
    enabled: !!movie?.libraryId,
  });

  const handlePlay = useCallback(() => {
    if (selectedVideo) {
      void goToPlayer(() => navigate(`/video-player/${selectedVideo.id}`));
    }
  }, [navigate, selectedVideo]);

  const handlePlayFromStart = useCallback(() => {
    if (selectedVideo) {
      void goToPlayer(() =>
        navigate(`/video-player/${selectedVideo.id}`, { state: { fromStart: true } }),
      );
    }
  }, [navigate, selectedVideo]);

  const isWatched = useMemo(
    () =>
      movie?.watchLists?.some(
        (watchList) => watchList.userId === currentUser?.id && watchList.watched,
      ) ?? false,
    [movie, currentUser],
  );

  const handleMarkWatched = useCallback(async () => {
    if (!movie || isUpdatingWatchState) {
      return;
    }

    await setMovieWatchState({ watched: !isWatched });
    await queryClient.invalidateQueries({ queryKey: ['movies', 'get', movie.id] });
    await queryClient.invalidateQueries({ queryKey: ['continueWatching'] });
    await queryClient.invalidateQueries({ queryKey: ['libraries'] });
  }, [movie, isUpdatingWatchState, isWatched, queryClient, setMovieWatchState]);

  useEffect(() => {
    // Analyse the video when it has no tracks yet, or when it was analysed before Dolby Atmos
    // detection existed (its tracks carry no Atmos information)
    const hasTracks = !!selectedVideo?.audioTracks && selectedVideo.audioTracks.length > 0;
    if (
      !selectedVideo?.id ||
      (hasTracks && !needsMediaFormatAnalysis(selectedVideo.audioTracks, selectedVideo.videoTracks))
    )
      return;
    if (resolvedVideoData.has(selectedVideo.id)) return;

    const videoId = selectedVideo.id;
    updateMediaInfo()
      .then(() => apiClient.get(API.videos.get(videoId)))
      .then((response) => {
        const updatedVideo = unwrapApiPayload<Video>(response.data);
        setResolvedVideoData((prev) => new Map(prev).set(videoId, updatedVideo));
      })
      .catch(() => {});
  }, [selectedVideo, resolvedVideoData, updateMediaInfo]);

  const effectiveVideo = useMemo(
    () => (selectedVideo ? (resolvedVideoData.get(selectedVideo.id) ?? selectedVideo) : null),
    [selectedVideo, resolvedVideoData],
  );

  // Audio track that will play for this user (their own pick or the library preference)
  const selectedAudioTrack = useMemo(() => {
    if (!effectiveVideo || !library) return undefined;
    return getAudioTrack(library.preferAudioLan ?? '', effectiveVideo) ?? undefined;
  }, [effectiveVideo, library]);

  const audioInfo = selectedAudioTrack
    ? formatAudioSummary(selectedAudioTrack, i18n.language)
    : undefined;

  const mediaFormatBadges = useMemo(
    () =>
      effectiveVideo && library
        ? getMediaFormatBadges(effectiveVideo.videoTracks, selectedAudioTrack)
        : [],
    [effectiveVideo, library, selectedAudioTrack],
  );

  const subtitleInfo = useMemo(() => {
    if (!effectiveVideo || !library) return undefined;
    const track = getSubtitleTrack(
      library.preferSubLan ?? '',
      library.subsMode ?? 'autoSubs',
      effectiveVideo,
      i18n.language,
      library.preferAudioLan,
    );
    if (typeof track === 'string') return t('none');
    return track ? formatSubtitleSummary(track, i18n.language, t('forcedTrack')) : undefined;
  }, [effectiveVideo, library, i18n.language, t]);

  const progress = getWatchProgress(selectedVideo, currentUser?.id);

  const infoItems = useMemo(
    () =>
      [
        (details?.year ?? movie?.year ?? '').split('-')[0],
        selectedVideo ? formatTimeForView(selectedVideo.runtime ?? 0) : '',
      ].filter(Boolean),
    [details?.year, movie?.year, selectedVideo],
  );

  return {
    movie,
    isLoading,
    library,
    videos,
    selectVideo,
    isDescriptionExpanded,
    setIsDescriptionExpanded,
    selectedVideo,
    effectiveVideo,
    setResolvedVideoData,
    isBackgroundVideoVisible,
    setIsBackgroundVideoVisible,
    isOptionsOpen,
    setIsOptionsOpen,
    moreInfoRequest,
    setMoreInfoRequest,
    handlePlay,
    handlePlayFromStart,
    handleMarkWatched,
    isWatched,
    audioInfo,
    subtitleInfo,
    mediaFormatBadges,
    progress,
    infoItems,
  };
}
