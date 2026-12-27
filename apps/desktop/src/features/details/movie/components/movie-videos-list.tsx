import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import type { Video } from '@seerial/domain';
import { useRef, useState } from 'react';
import { useRelatedContent } from '@/features/details';
import VideoCard from '@/shared/components/details/video-card';
import { NavigationScrollView } from '@/shared/components/navigation';
import { NavigationFocusKeys } from '@/shared/navigation/constants';

interface MovieVideosListProps {
  videos: Video[];
  selectedVideoId: string | undefined;
  selectVideo: (videoId: string) => void;
  thumbnailFallbackSrc?: string;
}

/** The videos of a movie made of several, as the episodes of a season. */
function MovieVideosList({
  videos,
  selectedVideoId,
  selectVideo,
  thumbnailFallbackSrc,
}: MovieVideosListProps) {
  const { navigateToRelated, hasRelatedContent } = useRelatedContent();
  const [isAnyVideoFocused, setIsAnyVideoFocused] = useState(false);
  // Only until the user moves: from then on the list scrolls to the focus with its animation
  const [isRestoringFocus, setIsRestoringFocus] = useState(true);
  const startIdRef = useRef(selectedVideoId);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  return (
    <NavigationScrollView
      className="gap-5 pt-5 z-10 w-full"
      direction="horizontal"
      scrollMode="center"
      focusedElementId={selectedVideoId}
      preferredChildFocusKey={selectedVideoId}
      isRestoringFocus={isRestoringFocus}
    >
      {videos.map((video, index) => (
        <VideoCard
          key={video.id}
          video={video}
          focusId={video.id}
          outOfFocus={!isAnyVideoFocused && selectedVideoId !== video.id}
          topInfo={String(index + 1)}
          thumbnailFallbackSrc={thumbnailFallbackSrc}
          onFocus={() => {
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
            setIsAnyVideoFocused(true);
            if (video.id !== startIdRef.current) setIsRestoringFocus(false);
            selectVideo(video.id);
          }}
          onBlur={() => {
            blurTimerRef.current = setTimeout(() => setIsAnyVideoFocused(false), 50);
          }}
          onArrowPress={(direction) => {
            if (direction === 'up') {
              setFocus(NavigationFocusKeys.details.playButton);
              return false;
            }
            if (direction === 'down' && hasRelatedContent) {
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

export default MovieVideosList;
