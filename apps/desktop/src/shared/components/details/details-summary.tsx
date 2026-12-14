import type { DetailsData, MediaFormatBadge } from '@seerial/domain';
import { useCallback, useState } from 'react';
import DownloadBadge from '@/features/downloads/components/download-badge';
import { NavigationButton } from '@/shared/components/navigation';
import FlexBox from '@/shared/components/ui/flex-box';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { useScene } from '@/shared/transitions/scene-context';
import { TransitionReveal } from '@/shared/transitions/scene-reveal';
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
  const scene = useScene();

  // Nothing is above the description: "up" stays
  const handleDescriptionArrow = useCallback((direction: string) => direction !== 'up', []);
  const hasWatchProgress =
    durationInfo !== undefined && timeWatchedInfo !== undefined && durationInfo > 0;

  const descriptionText = customDescription || details?.description;
  const hasRating = (!!details?.imdbScore && details.imdbScore !== -1) || !!details?.score;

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

      {hasRating ? (
        // The gap of the column goes with it while it is collapsed
        <TransitionReveal collapsedMargin="-0.6rem">
          <DetailsRating details={details} />
        </TransitionReveal>
      ) : null}

      {/* Its line stays too: a title may come without genres */}
      {(details?.genres || scene) && (
        <Tertiary className="text-[1.7vh]!" style={{ color: 'var(--text-secondary)' }}>
          {details?.genres || '\u00a0'}
        </Tertiary>
      )}

      {/* In the home and its details the space stays without a description: nothing moves */}
      {(descriptionText || scene) && (
        <FlexBox
          css={{
            maxWidth: descriptionMaxWidth,
            height: '9dvh',
            paddingTop: 3,
            paddingLeft: 5,
          }}
        >
          {descriptionText &&
            (clickableDescription ? (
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
            ))}
        </FlexBox>
      )}
    </FlexBox>
  );
}

export default DetailsSummary;
