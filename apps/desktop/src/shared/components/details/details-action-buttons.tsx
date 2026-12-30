import { Ellipsis, Eye, EyeOff, PlayIcon, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useRelatedContent } from '@/features/details';
import FlexBox from '@/shared/components/ui/flex-box';
import { MarkWatchedIcon, UnmarkWatchedIcon } from '@/shared/components/ui/icon-library';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import NavigationButton from '../navigation/navigation-button';

interface DetailsActionButtonsProps {
  handlePlay?: () => void;
  playLabel?: string;
  handlePlayFromStart?: () => void;
  handleMoreOptions?: () => void;
  handleMarkWatched?: () => void;
  handleToggleHideThumbnails?: () => void;
  timeWatchedInfo?: number;
  isWatched?: boolean;
  hideThumbnails?: boolean;
  /** Nothing is below the buttons: going down from them opens the related content. */
  opensRelatedOnDown?: boolean;
}

function DetailsActionButtons({
  handlePlay,
  playLabel,
  handlePlayFromStart,
  handleMoreOptions,
  handleMarkWatched,
  handleToggleHideThumbnails,
  timeWatchedInfo,
  isWatched,
  hideThumbnails,
  opensRelatedOnDown = false,
}: DetailsActionButtonsProps) {
  const { t } = useTranslation();
  const { navigateToRelated, hasRelatedContent } = useRelatedContent();
  const handleArrow =
    opensRelatedOnDown && hasRelatedContent
      ? (direction: string) => {
          if (direction === 'down') {
            navigateToRelated();
            return false;
          }
          return true;
        }
      : undefined;

  return (
    <FlexBox gap={1}>
      <NavigationButton
        onArrowPress={handleArrow}
        customKey={NavigationFocusKeys.details.playButton}
        text={playLabel ?? (timeWatchedInfo ? t('continueButton') : t('playButton'))}
        icon={<PlayIcon size={'3dvh'} fill="currentColor" stroke="currentColor" />}
        onClick={handlePlay}
        hideText
        animateText
      />
      {!!handlePlayFromStart && timeWatchedInfo !== undefined && timeWatchedInfo > 0 && (
        <NavigationButton
          onArrowPress={handleArrow}
          customKey={NavigationFocusKeys.details.playFromStartButton}
          text={t('playFromStart')}
          icon={<RotateCcw size={'3dvh'} stroke="currentColor" />}
          onClick={handlePlayFromStart}
          hideText
          animateText
        />
      )}
      <NavigationButton
        onArrowPress={handleArrow}
        customKey={NavigationFocusKeys.details.markWatchedButton}
        text={isWatched ? t('markAsUnwatched') : t('markAsWatched')}
        icon={isWatched ? <UnmarkWatchedIcon size="3.5dvh" /> : <MarkWatchedIcon size="3.5dvh" />}
        onClick={handleMarkWatched}
        hideText
        animateText
      />
      {handleToggleHideThumbnails && (
        <NavigationButton
          onArrowPress={handleArrow}
          customKey={NavigationFocusKeys.details.hideThumbnailsButton}
          text={hideThumbnails ? t('showCovers') : t('hideCovers')}
          icon={
            hideThumbnails ? (
              <EyeOff size={'3dvh'} stroke="currentColor" />
            ) : (
              <Eye size={'3dvh'} stroke="currentColor" />
            )
          }
          onClick={handleToggleHideThumbnails}
          hideText
          animateText
        />
      )}
      <NavigationButton
        onArrowPress={handleArrow}
        customKey={NavigationFocusKeys.details.optionsButton}
        text={t('moreButton')}
        icon={<Ellipsis size={'3dvh'} />}
        onClick={handleMoreOptions}
        hideText
        animateText
      />
    </FlexBox>
  );
}

export default DetailsActionButtons;
