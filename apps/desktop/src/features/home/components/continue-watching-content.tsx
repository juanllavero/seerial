import { getCurrentFocusKey } from '@noriginmedia/norigin-spatial-navigation';
import { API, apiClient } from '@seerial/api';
import type { ContinueWatchingVideoDTO } from '@seerial/domain';
import { useDataStore, useServerStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { NavigationScrollView } from '@/shared/components/navigation';
import { ListTitle } from '@/shared/components/text';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import ContentCard from '@/shared/components/ui/content-card';
import { preloadImages } from '@/shared/images/image-preload';
import { getHeroSize, getImageSrc } from '@/shared/images/image-source';
import { type PrefetchTarget, prefetchDetails, prefetchOnFocus } from '@/shared/prefetch/prefetch';

/** Cards at each side of the selected one whose posters are loaded ahead of the scroll. */
const PRELOAD_RADIUS = 12;
/** Cards at each side of the selected one whose large image is loaded ahead. */
const HERO_PRELOAD_RADIUS = 3;

function toPrefetchTarget(element: ContinueWatchingVideoDTO): PrefetchTarget {
  return {
    type: element.seriesId ? 'series' : 'movie',
    id: element.seriesId ?? element.movieId ?? '',
    details: element.details && {
      ...element.details,
      backgroundSrc: element.backgroundImage || element.details.backgroundSrc,
    },
    seasonNumber: element.seasonNumber,
  };
}

interface ContinueWatchingContentProps {
  continueWatching: ContinueWatchingVideoDTO[];
  selectedElement: ContinueWatchingVideoDTO | null;
  setSelectedElement: React.Dispatch<React.SetStateAction<ContinueWatchingVideoDTO | null>>;
}

function ContinueWatchingContent({
  continueWatching,
  selectedElement,
  setSelectedElement,
}: ContinueWatchingContentProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useServerStore((state) => state.currentUser);
  const setLastFocusedElementId = useDataStore((state) => state.setLastFocusedElementId);

  const [contextMenuElement, setContextMenuElement] = useState<ContinueWatchingVideoDTO | null>(
    null,
  );
  const [previousFocusKey, setPreviousFocusKey] = useState<string | undefined>(undefined);

  const selectedIndex = Math.max(
    0,
    continueWatching.findIndex((element) => element.id === selectedElement?.id),
  );

  useEffect(() => {
    preloadImages(
      continueWatching
        .slice(
          Math.max(0, selectedIndex - HERO_PRELOAD_RADIUS),
          selectedIndex + HERO_PRELOAD_RADIUS + 1,
        )
        .map((element) =>
          getImageSrc(element.backgroundImage ?? element.posterImage, { tmdbSize: getHeroSize() }),
        ),
    );
  }, [continueWatching, selectedIndex]);

  const handleOpenDetails = useCallback(
    (element: ContinueWatchingVideoDTO) => {
      void prefetchDetails(toPrefetchTarget(element));
      setLastFocusedElementId(element.id);
      navigate(
        `/details/${element.seriesId ? 'series' : 'movie'}/${element.seriesId ?? element.movieId}`,
        {
          state: {
            // The details of a series fall back to its poster: the season of the episode is better
            cachedDetails: element.details && {
              ...element.details,
              backgroundSrc: element.backgroundImage || element.details.backgroundSrc,
            },
            // Series: open on the season and episode the user is watching
            focusEpisodeId: element.episodeId,
            currentSeasonNumber: element.seasonNumber,
          },
        },
      );
    },
    [navigate, setLastFocusedElementId],
  );

  const handleLongPress = useCallback((element: ContinueWatchingVideoDTO) => {
    setPreviousFocusKey(getCurrentFocusKey() ?? element.id);
    setContextMenuElement(element);
  }, []);

  const handleMarkWatched = useCallback(
    async (element: ContinueWatchingVideoDTO) => {
      if (!currentUser?.id) return;
      try {
        await apiClient.patch(API.watchLists.updateWatchState, {
          videoId: element.videoId,
          timeWatched: element.duration * 60,
          watched: true,
        });
        await queryClient.invalidateQueries({ queryKey: ['continueWatching', 'getVideos'] });
      } catch {
        // Silently fail — user will see no visual change
      }
    },
    [currentUser, queryClient],
  );

  return (
    <>
      <ListTitle className="z-10 mt-5">{t('continueWatching')}</ListTitle>

      <NavigationScrollView
        className="gap-5 pb-10 z-10 w-full"
        direction="horizontal"
        scrollMode="center"
        isRestoringFocus={false}
        focusedElementId={selectedElement?.id}
      >
        {continueWatching.map((element: ContinueWatchingVideoDTO, index) => (
          <ContentCard
            key={element.id}
            imgSrc={element.posterImage ?? ''}
            eagerImage={Math.abs(index - selectedIndex) <= PRELOAD_RADIUS}
            customKey={element.id}
            width={'28dvh'}
            noInfo
            onFocus={() => {
              setSelectedElement(element);
              setLastFocusedElementId(element.id);
              prefetchOnFocus(toPrefetchTarget(element));
            }}
            aspectRatio="2/3"
            action={() => handleOpenDetails(element)}
            duration={element.duration}
            timeWatched={element.timeWatched}
            onLongPress={() => handleLongPress(element)}
          />
        ))}
      </NavigationScrollView>

      {contextMenuElement && (
        <CardContextMenu
          title={contextMenuElement.title}
          previousFocusKey={previousFocusKey}
          onClose={() => setContextMenuElement(null)}
          items={[
            {
              label: t('playButton'),
              action: () => navigate(`/video-player/${contextMenuElement.videoId}`),
            },
            {
              label: t('goToContent'),
              action: () => handleOpenDetails(contextMenuElement),
            },
            {
              label: t('markAsWatched'),
              action: () => handleMarkWatched(contextMenuElement),
            },
          ]}
        />
      )}
    </>
  );
}

export default memo(ContinueWatchingContent);
