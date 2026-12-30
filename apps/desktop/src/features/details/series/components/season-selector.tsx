import { DESKTOP_PADDING_LEFT, type Season } from '@seerial/domain';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OVER_VIDEO_MAX_WIDTH } from '@/shared/components/details/video-layout';
import { NavigationButton, NavigationScrollView } from '@/shared/components/navigation';
import Tertiary from '@/shared/components/text/tertiary';
import { getSeasonDisplayName } from '@/shared/utils/season-name';

interface SeasonSelectorProps {
  seasons: Season[];
  selectedSeasonId?: string;
  onSelectSeason: (season: Season) => void;
  /** The background video is on screen: the list makes room for it. */
  isVideoPlaying?: boolean;
}

function SeasonSelector({
  seasons,
  selectedSeasonId,
  onSelectSeason,
  isVideoPlaying = false,
}: SeasonSelectorProps) {
  const { t } = useTranslation();
  // The initial season is chosen by the parent: selecting one here would overwrite the season
  // requested by the navigation (continue watching, back from the player) before it is applied
  const sortedSeasons = useMemo(
    () => seasons.toSorted((a, b) => a.seasonNumber - b.seasonNumber),
    [seasons],
  );

  // The list follows the season the arrows are on, not only the selected one
  const [focusedSeasonId, setFocusedSeasonId] = useState<string>();

  // Once the list has its new width, it scrolls to the season again
  const [layoutKey, setLayoutKey] = useState('wide');
  const handleTransitionEnd = (event: React.TransitionEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    setLayoutKey(isVideoPlaying ? 'narrow' : 'wide');
  };

  // A mouse wheel only scrolls vertically on its own
  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const list = event.currentTarget.firstElementChild;
    if (list && Math.abs(event.deltaY) > Math.abs(event.deltaX)) list.scrollLeft += event.deltaY;
  };

  // Nothing to choose
  if (seasons.length === 1) return null;

  // White on the white pill of the focus would not be seen
  const getTextColor = (seasonId: string) => {
    if (focusedSeasonId === seasonId) return 'black';
    return selectedSeasonId === seasonId ? 'white' : 'rgb(255 255 255 / 0.55)';
  };

  return (
    <div
      className="z-10 w-full min-w-0 shrink-0 transition-[max-width] duration-500 ease-in-out"
      // Its left padding and the width over the video: it ends where the info does
      style={{
        maxWidth: isVideoPlaying
          ? `calc(${DESKTOP_PADDING_LEFT} + ${OVER_VIDEO_MAX_WIDTH})`
          : '100%',
      }}
      onWheel={handleWheel}
      onTransitionEnd={handleTransitionEnd}
    >
      {seasons.length > 1 && (
        <NavigationScrollView
          className="gap-5 z-10 w-full"
          direction="horizontal"
          scrollMode="center"
          focusedElementId={focusedSeasonId ?? selectedSeasonId}
          preferredChildFocusKey={selectedSeasonId}
          isRestoringFocus={false}
          layoutKey={layoutKey}
        >
          {sortedSeasons.map((season) => (
            <NavigationButton
              variant="ghost"
              key={season.id}
              customKey={season.id}
              className="shrink-0 rounded-xl! px-6"
              onFocus={() => setFocusedSeasonId(season.id)}
              onBlur={() => setFocusedSeasonId(undefined)}
              onClick={() => onSelectSeason(season)}
            >
              {/* The line takes no room: the text is centered in the pill with or without it */}
              <span className="relative">
                <Tertiary
                  className="uppercase font-semibold!"
                  style={{ color: getTextColor(season.id) }}
                >
                  {getSeasonDisplayName(season, t)}
                </Tertiary>
                {selectedSeasonId === season.id && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1 left-0 h-0.5 w-full"
                    style={{ backgroundColor: getTextColor(season.id) }}
                  />
                )}
              </span>
            </NavigationButton>
          ))}
        </NavigationScrollView>
      )}
    </div>
  );
}

export default memo(SeasonSelector);
