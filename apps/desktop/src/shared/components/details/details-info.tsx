import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavigationScrollView } from '@/shared/components/navigation';
import FlexBox from '@/shared/components/ui/flex-box';
import Image from '@/shared/components/ui/image';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { useLingering } from '@/shared/hooks/use-lingering';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { setInputLocked } from '@/shared/transitions/input-lock';
import { useScene } from '@/shared/transitions/scene-context';
import { TransitionReveal } from '@/shared/transitions/scene-reveal';
import ListTitle from '../text/list-title';
import Subtitle from '../text/subtitle';
import Tertiary from '../text/tertiary';
import DetailsActionButtons from './details-action-buttons';
import DetailsCastCard from './details-cast-card';
import DetailsCredits from './details-credits';
import DetailsFileInfo from './details-file-info';
import DetailsHeader from './details-header';
import type { DetailsInfoProps } from './details-info.types';
import DetailsSummary from './details-summary';
import DetailsTechnicalInfo from './details-technical-info';

/** The same as `--description-fade` in global.css */
const DESCRIPTION_FADE_MS = 220;

function buildCastFocusKey(name: string, character: string, profileImage: string): string {
  const rawKey = `${name}-${character}-${profileImage}`;
  return `details-cast-${rawKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
}

function DetailsInfo({
  details,
  subtitle,
  infoItems,
  durationInfo,
  timeWatchedInfo,
  customDescription,
  handlePlay,
  handlePlayFromStart,
  handleMoreOptions,
  handleMarkWatched,
  handleToggleHideThumbnails,
  videoInfo,
  downloadKeys,
  mediaFormatBadges,
  audioInfo,
  subtitleInfo,
  displayOptions,
  behaviorOptions,
  cast,
  isExpandedImageLandscape = false,
  expandedImageSrc,
  expandedTitle,
  video,
  credits,
  onDescriptionExpandedChange,
  moreInfoRequest = 0,
  onDescriptionClick,
}: DetailsInfoProps) {
  const {
    isWatched,
    hideUnwatchedThumbnails,
    hideButtons,
    logoHeight,
    descriptionMaxWidth,
    opensRelatedOnDown,
  } = displayOptions ?? {};
  const { enableKeyboardBack = true, disableInitialFocus = false } = behaviorOptions ?? {};

  const { t } = useTranslation();
  const scene = useScene();
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  // The description fades over the info, which stays under it meanwhile
  const isDescriptionMounted = useLingering(isDescriptionExpanded, DESCRIPTION_FADE_MS);
  const isInfoMounted = useLingering(!isDescriptionExpanded, DESCRIPTION_FADE_MS);
  const isDescriptionOpening = isDescriptionExpanded && isInfoMounted;
  const [focusedCastId, setFocusedCastId] = useState<string | undefined>();
  // The same person may come twice with the same character: React and focus keys must be unique
  const castMembers = useMemo(
    () => [
      ...new Map(
        (cast ?? []).map((person) => [
          buildCastFocusKey(person.name, person.character, person.profileImage),
          person,
        ]),
      ).values(),
    ],
    [cast],
  );
  const descriptionText = customDescription || details?.description;
  const fullTitle = expandedTitle || subtitle || details?.title;
  const firstCastFocusKey = useMemo(
    () =>
      castMembers.length > 0
        ? buildCastFocusKey(
            castMembers[0]?.name ?? '',
            castMembers[0]?.character ?? '',
            castMembers[0]?.profileImage ?? '',
          )
        : undefined,
    [castMembers],
  );

  // Opened from the options menu: there may be no description button to go back to
  const openedFromMenuRef = useRef(false);

  const closeExpandedDescription = useCallback(() => {
    setIsDescriptionExpanded(false);

    const focusKey = openedFromMenuRef.current
      ? NavigationFocusKeys.details.playButton
      : NavigationFocusKeys.details.descriptionButton;
    openedFromMenuRef.current = false;
    requestAnimationFrame(() => {
      setFocus(focusKey);
    });
  }, []);

  const openExpandedDescription = useCallback(() => {
    if (!descriptionText) {
      return;
    }

    setIsDescriptionExpanded(true);
  }, [descriptionText]);

  // What the page has around the info (the episodes) leaves and comes back with it
  useEffect(() => {
    onDescriptionExpandedChange?.(!isInfoMounted);
  }, [isInfoMounted, onDescriptionExpandedChange]);

  // What is still under the description must not take the focus
  useEffect(() => {
    if (!isDescriptionOpening) return;
    setInputLocked('details-description', true);
    return () => setInputLocked('details-description', false);
  }, [isDescriptionOpening]);

  // Requested from the options menu: it also works for content without description
  useEffect(() => {
    if (moreInfoRequest === 0) return;
    openedFromMenuRef.current = true;
    setIsDescriptionExpanded(true);
  }, [moreInfoRequest]);

  useKeyboardBack({
    enabled: enableKeyboardBack,
    navigateOnBack: !isDescriptionExpanded,
    preAction: isDescriptionExpanded ? closeExpandedDescription : undefined,
    capture: isDescriptionExpanded,
    stopPropagation: isDescriptionExpanded,
  });

  useEffect(() => {
    if (disableInitialFocus) {
      return;
    }

    if (isDescriptionExpanded) {
      return;
    }

    setFocus(NavigationFocusKeys.details.playButton);
  }, [disableInitialFocus, isDescriptionExpanded]);

  useEffect(() => {
    if (!isDescriptionExpanded || !firstCastFocusKey) {
      return;
    }

    setFocusedCastId(firstCastFocusKey);

    const frame = window.requestAnimationFrame(() => {
      setFocus(firstCastFocusKey);
    });

    return () => {
      window.cancelAnimationFrame(frame);
    };
    // Avoid calling prop callback in effect; instead, call directly in the handler where state changes
    // If you need to synchronize, lift state up to a shared Provider or use a shared state management
    // Remove prop callback call from effect
  }, [isDescriptionExpanded, firstCastFocusKey]);

  return (
    <>
      {isInfoMounted && (
        <FlexBox
          data-details-info
          direction="column"
          justify="end"
          width={'100%'}
          className="z-50"
          padding="0 4rem"
        >
          <DetailsHeader details={details} subtitle={subtitle} logoHeight={logoHeight} />
          <DetailsSummary
            details={details}
            infoItems={infoItems}
            durationInfo={durationInfo}
            timeWatchedInfo={timeWatchedInfo}
            mediaFormatBadges={mediaFormatBadges}
            downloadKeys={downloadKeys}
            customDescription={customDescription}
            // Going back to the home the description is plain text from the first moment
            clickableDescription={!!onDescriptionClick || (!hideButtons && scene?.mode !== 'home')}
            onDescriptionClick={onDescriptionClick ?? openExpandedDescription}
            descriptionMaxWidth={descriptionMaxWidth}
          />

          {!hideButtons && (
            <TransitionReveal fullWidth>
              <FlexBox
                className="flex-row"
                width={'100%'}
                justify="space-between"
                align="center"
                css={{
                  paddingTop: 50,
                  gap: 10,
                }}
              >
                <DetailsActionButtons
                  handlePlay={handlePlay}
                  handlePlayFromStart={handlePlayFromStart}
                  handleMoreOptions={handleMoreOptions}
                  handleMarkWatched={handleMarkWatched}
                  handleToggleHideThumbnails={handleToggleHideThumbnails}
                  timeWatchedInfo={timeWatchedInfo}
                  isWatched={isWatched}
                  hideUnwatchedThumbnails={hideUnwatchedThumbnails}
                  opensRelatedOnDown={opensRelatedOnDown}
                />
                <DetailsTechnicalInfo
                  videoInfo={videoInfo}
                  audioInfo={audioInfo}
                  subtitleInfo={subtitleInfo}
                />
              </FlexBox>
            </TransitionReveal>
          )}
        </FlexBox>
      )}
      {isDescriptionMounted && (
        <FlexBox
          direction="column"
          justify="space-between"
          width="100dvw"
          height="100dvh"
          padding="4dvh 0 0 0"
          className={`absolute z-100 top-0 bg-black/80 ${isDescriptionExpanded ? '' : 'pointer-events-none'}`}
          data-details-description={isDescriptionExpanded ? 'open' : 'closing'}
        >
          <FlexBox align="start" height={'100%'} gap={5} padding="0 5dvh">
            <FlexBox
              className="shrink-0 overflow-hidden rounded-xl bg-black/35"
              css={{
                height: isExpandedImageLandscape ? '44dvh' : '58dvh',
                width: 'auto',
                aspectRatio: isExpandedImageLandscape ? '16 / 9' : '3 / 4',
              }}
            >
              <Image
                url={expandedImageSrc}
                fallbackSrc="/img/fileNotFound.jpg"
                alt={fullTitle}
                width="100%"
                height="100%"
                objectFit="cover"
              />
            </FlexBox>

            <FlexBox direction="column" gap={1.2} css={{ minWidth: 0, flex: 1 }}>
              {!!fullTitle && <Subtitle className="line-clamp-2">{fullTitle}</Subtitle>}
              <Tertiary
                className="overflow-y-auto pr-2"
                style={{
                  color: 'var(--text-secondary)',
                  maxHeight: video?.mediaInfo ? '20dvh' : '40dvh',
                }}
              >
                {descriptionText}
              </Tertiary>
              {credits && <DetailsCredits credits={credits} />}
              {video && <DetailsFileInfo video={video} />}
            </FlexBox>
          </FlexBox>

          {castMembers.length > 0 && (
            <FlexBox direction="column" gap={1.2} width="100%" height={'35dvh'}>
              <ListTitle style={{ color: 'var(--text-primary)' }}>{t('cast')}</ListTitle>
              <NavigationScrollView
                direction="horizontal"
                className="w-full gap-4 pb-[2dvh]"
                scrollMode="center"
                focusedElementId={focusedCastId}
                isRestoringFocus={false}
              >
                {castMembers.map((person) => {
                  const focusKey = buildCastFocusKey(
                    person.name,
                    person.character,
                    person.profileImage,
                  );

                  return (
                    <DetailsCastCard
                      key={focusKey}
                      person={person}
                      focusKey={focusKey}
                      onFocused={setFocusedCastId}
                      isSelected={focusedCastId === focusKey}
                    />
                  );
                })}
              </NavigationScrollView>
            </FlexBox>
          )}
        </FlexBox>
      )}
    </>
  );
}

export default DetailsInfo;
