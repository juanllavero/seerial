import { DESKTOP_PADDING_LEFT } from '@seerial/domain';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { useSettingsStore } from '@/shared/stores';

export const MAX_SKELETON_COUNT = 10;

/** Placeholder of a horizontal list of videos while it loads. */
function VideoRowSkeleton({ count = MAX_SKELETON_COUNT }: { count?: number }) {
  const { cardRoundness } = useSettingsStore((state) => ({
    cardRoundness: state.settings.cardRoundness,
  }));

  return (
    <div
      className="appear-delayed flex gap-5 pt-5 z-10 w-full overflow-hidden"
      style={{ paddingLeft: DESKTOP_PADDING_LEFT }}
    >
      {Array.from({ length: Math.min(count, MAX_SKELETON_COUNT) }, (_, i) => `skeleton-${i}`).map(
        (key) => (
          <div
            key={key}
            className={`shrink-0 p-0 ${cardRoundness} scale-95 transition-all duration-350`}
            style={{ height: '22vh' }}
          >
            <Skeleton
              className={`shrink-0 ${cardRoundness} h-full w-full`}
              style={{ aspectRatio: '16/9' }}
            />
          </div>
        ),
      )}
    </div>
  );
}

export default VideoRowSkeleton;
