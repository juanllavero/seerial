import { useTranslation } from 'react-i18next';
import InfoBadge from '@/shared/components/ui/info-badge';
import { formatRemainingTime } from '@/shared/utils/remaining-time';

interface DetailsWatchProgressBadgeProps {
  durationInfo: number;
  timeWatchedInfo: number;
}

function DetailsWatchProgressBadge({
  durationInfo,
  timeWatchedInfo,
}: DetailsWatchProgressBadgeProps) {
  const { t } = useTranslation();
  const watchedMinutes = timeWatchedInfo / 60;
  const remainingMinutes = Math.max(durationInfo - watchedMinutes, 0);
  const watchProgress = Math.min((watchedMinutes / durationInfo) * 100, 100);
  const progressRadius = 10;
  const progressCircumference = 2 * Math.PI * progressRadius;
  const progressOffset = progressCircumference - (watchProgress / 100) * progressCircumference;

  return (
    <InfoBadge>
      <svg aria-hidden="true" className="size-[1.7dvh]! shrink-0" viewBox="0 0 24 24">
        <circle
          cx="12"
          cy="12"
          r={progressRadius}
          stroke="rgba(255, 255, 255, 0.2)"
          strokeWidth="4"
          fill="none"
        />
        <circle
          cx="12"
          cy="12"
          r={progressRadius}
          stroke="var(--app-color)"
          strokeDasharray={progressCircumference}
          strokeDashoffset={progressOffset}
          strokeLinecap="round"
          strokeWidth="4"
          fill="none"
          transform="rotate(-90 12 12)"
        />
      </svg>
      <div>{formatRemainingTime(remainingMinutes, t)}</div>
    </InfoBadge>
  );
}

export default DetailsWatchProgressBadge;
