import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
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
import { setHomeSelection, useHomeSelection } from '@/features/scene/home-selection';
import ContentCard from '@/shared/components/ui/content-card';
import { preloadImages } from '@/shared/images/image-preload';
import { getBackdropSize, getHeroSize, getImageSrc } from '@/shared/images/image-source';
import { type PrefetchTarget, prefetchDetails, prefetchOnFocus } from '@/shared/prefetch/prefetch';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { goToPlayer } from '@/shared/transitions/screen-cover';
import { forgetOrigin } from '@/shared/transitions/card-transition';
import { HOME_TRANSITION } from '@/shared/transitions/home-to-details';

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
  /** The scene is showing the details: the list is going out (or already out). */
  hidden?: boolean;
}

function ContinueWatchingContent({
  continueWatching,
  hidden = false,
}: ContinueWatchingContentProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUser = useServerStore((state) => state.currentUser);
  const setLastFocusedElementId = useDataStore((state) => state.setLastFocusedElementId);

  const selectedElement = useHomeSelection((state) => state.element);

  const [contextMenuElement, setContextMenuElement] = useState<ContinueWatchingVideoDTO | null>(
    null,
  );
  const [previousFocusKey, setPreviousFocusKey] = useState<string | undefined>(undefined);

  // Stays mounted under the details: a list refreshed meanwhile (something was marked as watched)
  // is mounted again there, out of sight, so that it scrolls to where its selected card is now
  const [rendered, setRendered] = useState({ list: continueWatching, version: 0 });
  if (rendered.list !== continueWatching) {
    setRendered({
      list: continueWatching,
      version: hidden ? rendered.version + 1 : rendered.version,
    });
  }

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
      // Opened from the home: going back from it is the scene's business, not a card's
      forgetOrigin(
        element.seriesId ? 'series' : 'movie',
        element.seriesId ?? element.movieId ?? '',
      );
      // The scene fades in the darkened background: better if it is already loaded
      preloadImages([
        getImageSrc(element.backgroundImage ?? element.posterImage, {
          tmdbSize: getBackdropSize(),
        }),
      ]);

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

  // The list is inside the focus container of the scene, which covers the screen: going up does not
  // find the header (it is inside the container), so it is focused by hand
  const handleArrowPress = useCallback((direction: string) => {
    if (direction !== 'up') return true;
    setFocus(NavigationFocusKeys.topBar.container);
    return false;
  }, []);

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
      <div
        className="z-10 flex w-full flex-col"
        style={{
          gap: '1rem',
          opacity: hidden ? 0 : 1,
          transform: hidden ? 'translateY(60dvh)' : 'none',
          // It leaves quickly going to the details, and comes back at the pace of the info above it
          transition: `transform ${hidden ? HOME_TRANSITION.leaveMs : HOME_TRANSITION.infoMs}ms ${HOME_TRANSITION.returnEase}, opacity ${HOME_TRANSITION.leaveMs}ms ease-out`,
        }}
      >
        <ListTitle className="mt-5">{t('continueWatching')}</ListTitle>

        <NavigationScrollView
          key={rendered.version}
          // Under the details the arrows must not reach its cards
          focusable={!hidden}
          className="gap-(--card-gap) pb-10 z-10 w-full"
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
                setHomeSelection(element);
                setLastFocusedElementId(element.id);
                prefetchOnFocus(toPrefetchTarget(element));
              }}
              aspectRatio="2/3"
              onArrowPress={handleArrowPress}
              action={() => handleOpenDetails(element)}
              duration={element.duration}
              timeWatched={element.timeWatched}
              onLongPress={() => handleLongPress(element)}
            />
          ))}
        </NavigationScrollView>
      </div>

      {contextMenuElement && (
        <CardContextMenu
          title={contextMenuElement.title}
          previousFocusKey={previousFocusKey}
          onClose={() => setContextMenuElement(null)}
          items={[
            {
              label: t('playButton'),
              action: () => void goToPlayer(() => navigate(`/video-player/${contextMenuElement.videoId}`)),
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
