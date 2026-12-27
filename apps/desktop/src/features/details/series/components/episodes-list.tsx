import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import type { Episode, Season } from '@seerial/domain';
import { t } from 'i18next';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRelatedContent } from '@/features/details';
import VideoCard from '@/shared/components/details/video-card';
import VideoRowSkeleton, {
  MAX_SKELETON_COUNT,
} from '@/shared/components/details/video-row-skeleton';
import { NavigationScrollView } from '@/shared/components/navigation';
import { NavigationFocusKeys } from '@/shared/navigation/constants';

interface EpisodesListProps {
  selectedSeason: Season | null;
  selectedEpisode: Episode | null;
  selectEpisode: (episode: Episode) => void;
  isRestoringFocus?: boolean;
  isLoading?: boolean;
  skeletonCount?: number;
  hideUnwatchedThumbnails?: boolean;
  seasonBackgroundSrc?: string;
  /** There are no seasons under the episodes: going down from them opens the related content. */
  opensRelatedOnDown?: boolean;
}

function EpisodesList({
  selectedSeason,
  selectedEpisode,
  selectEpisode,
  isRestoringFocus = true,
  isLoading = false,
  skeletonCount = MAX_SKELETON_COUNT,
  hideUnwatchedThumbnails = false,
  seasonBackgroundSrc,
  opensRelatedOnDown = false,
}: EpisodesListProps) {
  const { navigateToRelated, hasRelatedContent } = useRelatedContent();
  const [isAnyEpisodeFocused, setIsAnyEpisodeFocused] = useState(false);
  // Mounted again (the full description closed): it is already on its episode, with no movement,
  // until the user goes into the list
  const [startId, setStartId] = useState(selectedEpisode?.id);
  const isAtStart = !!startId && selectedEpisode?.id === startId;
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sortedEpisodes = useMemo(() => {
    if (!selectedSeason) {
      return [];
    }

    return selectedSeason.episodes.toSorted((a, b) => a.episodeNumber - b.episodeNumber);
  }, [selectedSeason]);

  useEffect(() => {
    if (!isRestoringFocus || !selectedEpisode?.id) {
      return;
    }

    setFocus(selectedEpisode.id);
  }, [selectedEpisode?.id, isRestoringFocus]);

  if (isLoading) {
    return <VideoRowSkeleton count={skeletonCount} />;
  }

  return (
    <NavigationScrollView
      className="gap-5 pt-5 z-10 w-full"
      direction="horizontal"
      scrollMode="center"
      focusedElementId={selectedEpisode?.id}
      // Coming from above, the focus goes to the current episode instead of the first one
      preferredChildFocusKey={selectedEpisode?.id}
      isRestoringFocus={isRestoringFocus || isAtStart}
    >
      {sortedEpisodes.map((episode) => (
        <VideoCard
          key={episode.id}
          video={episode.video}
          focusId={episode.id}
          outOfFocus={!isAnyEpisodeFocused && selectedEpisode?.id !== episode.id}
          topInfo={`${t('episodeLetter')}${episode.episodeNumber}`}
          hideUnwatchedThumbnail={hideUnwatchedThumbnails}
          thumbnailFallbackSrc={seasonBackgroundSrc}
          onFocus={() => {
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
            setIsAnyEpisodeFocused(true);
            setStartId(undefined);
            selectEpisode(episode);
          }}
          onBlur={() => {
            blurTimerRef.current = setTimeout(() => setIsAnyEpisodeFocused(false), 50);
          }}
          onArrowPress={(direction) => {
            if (direction === 'up') {
              setFocus(NavigationFocusKeys.details.playButton);
              return false;
            }
            if (direction === 'down' && opensRelatedOnDown && hasRelatedContent) {
              navigateToRelated();
              return false;
            }
            return true;
          }}
        />
      ))}
    </NavigationScrollView>
  );
}

export default EpisodesList;
