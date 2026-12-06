import type { DetailsData, MediaFormatBadge } from '@seerial/domain';
import { useCallback, useState } from 'react';
import { useRelatedContent } from '@/features/details';
import DownloadBadge from '@/features/downloads/components/download-badge';
import { NavigationButton } from '@/shared/components/navigation';
import FlexBox from '@/shared/components/ui/flex-box';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import Tertiary from '../text/tertiary';
import DetailsRating from './details-rating';
import DetailsWatchProgressBadge from './details-watch-progress-badge';
import MediaFormatLogos from './media-format-logos';

interface DetailsSummaryProps {
  details: DetailsData | undefined;
  infoItems?: string[];
  durationInfo?: number;
  timeWatchedInfo?: number;
  mediaFormatBadges?: MediaFormatBadge[];
  downloadKeys?: string[];
  customDescription?: string;
  clickableDescription?: boolean;
  onDescriptionClick?: () => void;
  descriptionMaxWidth?: string;
}

function DetailsSummary({
  details,
  infoItems,
  durationInfo,
  timeWatchedInfo,
  mediaFormatBadges,
  downloadKeys,
  customDescription,
  clickableDescription = false,
  onDescriptionClick,
  descriptionMaxWidth = '50dvh',
}: DetailsSummaryProps) {
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const { navigateToRelated, hasRelatedContent } = useRelatedContent();

  // Nothing is above the description: "up" stays; "right" opens the related content like the
  // last action button does (without these the focus jumped to hidden elements)
  const handleDescriptionArrow = useCallback(
    (direction: string) => {
      if (direction === 'up') return false;
      if (direction === 'right') {
        if (hasRelatedContent) navigateToRelated();
        return false;
      }
      return true;
    },
    [hasRelatedContent, navigateToRelated],
  );
  const hasWatchProgress =
    durationInfo !== undefined && timeWatchedInfo !== undefined && durationInfo > 0;

  const descriptionText = customDescription || details?.description;

  return (
    <FlexBox gap={0.6} direction="column">
      {infoItems && infoItems.length > 0 ? (
        <FlexBox gap={1.5} align="center">
          {[...new Set(infoItems.filter(Boolean))].map((item) => (
            <Tertiary key={`info-item-${item}`}>{item}</Tertiary>
          ))}

          {!!mediaFormatBadges && mediaFormatBadges.length > 0 && (
            <MediaFormatLogos badges={mediaFormatBadges} className="py-[0.4dvh]" />
          )}

          {hasWatchProgress && (
            <DetailsWatchProgressBadge
              durationInfo={durationInfo}
              timeWatchedInfo={timeWatchedInfo}
            />
          )}

          {!!downloadKeys?.length && <DownloadBadge keys={downloadKeys} />}
        </FlexBox>
      ) : null}

      <DetailsRating details={details} />

      {details?.genres && (
        <Tertiary className="text-[1.7vh]!" style={{ color: 'var(--text-secondary)' }}>
          {details.genres}
        </Tertiary>
      )}

      {descriptionText && (
        <FlexBox
          css={{
            maxWidth: descriptionMaxWidth,
            height: '9dvh',
            paddingTop: 3,
            paddingLeft: 5,
          }}
        >
          {clickableDescription ? (
            <NavigationButton
              customKey={NavigationFocusKeys.details.descriptionButton}
              title={descriptionText}
              onClick={onDescriptionClick}
              onFocus={() => setDescriptionFocused(true)}
              onBlur={() => setDescriptionFocused(false)}
              onArrowPress={handleDescriptionArrow}
              variant="ghost"
              className="h-[10dvh] w-full max-h-none! justify-start! items-start! rounded-lg! p-2! translate-x-[-1dvh] whitespace-normal!"
            >
              <div className="w-full overflow-hidden">
                <Tertiary
                  className="line-clamp-3! text-left"
                  style={{
                    color: descriptionFocused ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {descriptionText}
                </Tertiary>
              </div>
            </NavigationButton>
          ) : (
            <Tertiary
              className="line-clamp-3 ellipsis text-left"
              style={{ color: 'var(--text-secondary)' }}
            >
              {descriptionText}
            </Tertiary>
          )}
        </FlexBox>
      )}
    </FlexBox>
  );
}

export default DetailsSummary;
