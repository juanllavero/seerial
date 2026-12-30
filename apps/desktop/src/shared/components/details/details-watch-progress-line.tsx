import { useTranslation } from 'react-i18next';
import { formatRemainingTime } from '@/shared/utils/remaining-time';
import Tertiary from '../text/tertiary';

interface DetailsWatchProgressLineProps {
  durationInfo: number;
  timeWatchedInfo: number;
}

/** How far a movie has been watched: a bar and the time left. */
function DetailsWatchProgressLine({
  durationInfo,
  timeWatchedInfo,
}: DetailsWatchProgressLineProps) {
  const { t } = useTranslation();
  const watchedMinutes = timeWatchedInfo / 60;
  const remainingMinutes = Math.max(durationInfo - watchedMinutes, 0);
  const watchProgress = Math.min((watchedMinutes / durationInfo) * 100, 100);

  return (
    <div className="flex items-center gap-[2dvh]">
      <div aria-hidden="true" className="h-[0.4dvh] w-[32dvh] rounded-full bg-white/20">
        <div className="h-full rounded-full bg-stone-100" style={{ width: `${watchProgress}%` }} />
      </div>
      <Tertiary className="text-[1.7vh]!" style={{ color: 'var(--text-secondary)' }}>
        {formatRemainingTime(remainingMinutes, t)}
      </Tertiary>
    </div>
  );
}

export default DetailsWatchProgressLine;
