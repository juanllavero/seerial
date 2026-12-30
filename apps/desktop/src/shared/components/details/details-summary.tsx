import type { DetailsData, MediaFormatBadge } from '@seerial/domain';
import { Fragment, useCallback, useState } from 'react';
import DownloadBadge from '@/features/downloads/components/download-badge';
import { NavigationButton } from '@/shared/components/navigation';
import FlexBox from '@/shared/components/ui/flex-box';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { HOME_TRANSITION } from '@/shared/transitions/home-to-details';
import { useScene } from '@/shared/transitions/scene-context';
import { TransitionReveal } from '@/shared/transitions/scene-reveal';
import Tertiary from '../text/tertiary';
import DetailsRating from './details-rating';
import DetailsWatchProgressBadge from './details-watch-progress-badge';
import DetailsWatchProgressLine from './details-watch-progress-line';
import MediaFormatBadges from './media-format-badges';
import { OVER_VIDEO_MAX_WIDTH } from './video-layout';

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
  /** In the details, the progress goes under the description. The home has it in the info row. */
  showProgressLine?: boolean;
  isVideoPlaying?: boolean;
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
  showProgressLine = false,
  isVideoPlaying = false,
}: DetailsSummaryProps) {
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const scene = useScene();

  // Nothing is above the description: "up" stays
  const handleDescriptionArrow = useCallback((direction: string) => direction !== 'up', []);
  const hasWatchProgress =
    durationInfo !== undefined && timeWatchedInfo !== undefined && durationInfo > 0;

  const isHome = scene?.mode === 'home';
  // As the rest of what changes between the home and the details (TransitionReveal)
  const timing = `${HOME_TRANSITION.infoMs}ms ${isHome ? HOME_TRANSITION.returnEase : HOME_TRANSITION.ease}`;
  const descriptionText = customDescription || details?.description;
  // The home has no rating: going back to it, it leaves at once, as the format badges do
  const hasRating =
    scene?.mode !== 'home' &&
    ((!!details?.imdbScore && details.imdbScore !== -1) || !!details?.score);

  // What is separated by dots. The formats close the list
  const entries = [...new Set(infoItems?.filter(Boolean))].map((item) => ({
    key: `info-item-${item}`,
    node: (<Tertiary>{item}</Tertiary>) as React.ReactNode,
  }));
  if (hasRating) entries.push({ key: 'rating', node: <DetailsRating details={details} /> });
  if (mediaFormatBadges && mediaFormatBadges.length > 0) {
    entries.push({
      key: 'formats',
      node: <MediaFormatBadges badges={mediaFormatBadges} className="py-[0.4dvh]" />,
    });
  }

  return (
    <FlexBox gap={0.6} direction="column">
      {entries.length > 0 ? (
        <FlexBox gap={1.5} align="center">
          {entries.map(({ key, node }, index) => (
            <Fragment key={key}>
              {index > 0 && (
                <Tertiary aria-hidden="true" className="text-stone-400!">
                  ·
                </Tertiary>
              )}
              {node}
            </Fragment>
          ))}

          {scene?.mode === 'home' && hasWatchProgress && (
            <DetailsWatchProgressBadge
              durationInfo={durationInfo}
              timeWatchedInfo={timeWatchedInfo}
            />
          )}

          {!!downloadKeys?.length && <DownloadBadge keys={downloadKeys} />}
        </FlexBox>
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
            maxWidth: isVideoPlaying ? OVER_VIDEO_MAX_WIDTH : descriptionMaxWidth,
            // The home has less room: its info rests on the list, and grows up towards the header
            height: isHome ? '9dvh' : '10dvh',
            marginBottom: isHome ? 0 : '1.25rem',
            transition: `height ${timing}, margin-bottom ${timing}, max-width 500ms ease-in-out`,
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

      {showProgressLine && scene?.mode !== 'home' && hasWatchProgress && timeWatchedInfo > 0 && (
        <TransitionReveal>
          <div className="pb-[2dvh]">
            <DetailsWatchProgressLine
              durationInfo={durationInfo}
              timeWatchedInfo={timeWatchedInfo}
            />
          </div>
        </TransitionReveal>
      )}
    </FlexBox>
  );
}

export default DetailsSummary;
