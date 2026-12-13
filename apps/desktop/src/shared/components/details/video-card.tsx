import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import type { Video } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { Check } from 'lucide-react';
import { memo } from 'react';
import { useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import CardOutline from '@/shared/components/ui/card-outline';
import Image from '@/shared/components/ui/image';
import {
  useBadgedImageClass,
  useCardBadgeClass,
} from '@/shared/components/ui/use-card-badge-class';
import WatchProgressBar from '@/shared/components/ui/watch-progress-bar';
import { useSettingsStore } from '@/shared/stores';
import { goToPlayer } from '@/shared/transitions/screen-cover';
import { getWatchProgress } from '@/shared/utils/watch-progress';
import Tertiary from '../text/tertiary';

interface VideoCardProps {
  video: Video;
  focusId?: string;
  outOfFocus?: boolean;
  topInfo?: string;
  hideUnwatchedThumbnail?: boolean;
  thumbnailFallbackSrc?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  onArrowPress?: (direction: string) => boolean | undefined;
}

function VideoCard({
  video,
  focusId,
  outOfFocus,
  topInfo,
  hideUnwatchedThumbnail,
  thumbnailFallbackSrc,
  onFocus,
  onBlur,
  onArrowPress,
}: VideoCardProps) {
  const navigate = useNavigate();
  const { currentUser } = useServerStore(
    (state) => ({
      currentUser: state.currentUser,
    }),
    shallow,
  );
  const { cardRoundness } = useSettingsStore((state) => ({
    cardRoundness: state.settings.cardRoundness,
  }));
  const badgeClass = useCardBadgeClass('topRight', 'top-2.5 right-2.5');
  const imageClass = useBadgedImageClass(!!topInfo);
  const { ref, focused } = useFocusable({
    focusKey: focusId,
    onFocus: () => onFocus?.(),
    onBlur: () => onBlur?.(),
    onEnterPress: handlePlay,
    onArrowPress: onArrowPress ? (direction) => onArrowPress(direction) ?? true : undefined,
  });

  function handlePlay() {
    void goToPlayer(() => navigate(`/video-player/${video.id}`));
  }

  const isVideoWatched = video.watchLists.some(
    (watchList) => watchList.userId === currentUser?.id && watchList.watched,
  );

  const progress = getWatchProgress(video, currentUser?.id);

  const imageSrc = hideUnwatchedThumbnail && !isVideoWatched ? thumbnailFallbackSrc : video.imgSrc;

  return (
    <div
      ref={ref}
      data-focus-key={focusId}
      className={`relative shrink-0 overflow-hidden p-0 ${outOfFocus ? 'opacity-50' : ''}
      ${cardRoundness} transition-all duration-350 ${focused ? 'transform scale-100' : 'scale-95'}`}
      style={{
        height: '22vh',
      }}
    >
      <Image
        url={imageSrc}
        height="100%"
        width="100%"
        className={`h-full w-full rounded-[inherit] ${imageClass}`}
        aspectRatio="16/9"
        tmdbSize="w500"
      />
      {!!progress && (
        <WatchProgressBar duration={progress.duration} timeWatched={progress.timeWatched} showAny />
      )}
      {topInfo && (
        <div
          className={`flex items-center gap-2 bg-black/70 px-[0.9dvh] py-[0.5dvh] text-sm ${badgeClass}`}
        >
          {isVideoWatched && <Check strokeWidth={3} size={24} />}
          <Tertiary>{topInfo}</Tertiary>
        </div>
      )}
      <CardOutline focused={focused} />
    </div>
  );
}

export default memo(VideoCard);
