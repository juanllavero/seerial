import type { Season } from '@seerial/domain';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRelatedContent } from '@/features/details';
import { NavigationButton, NavigationScrollView } from '@/shared/components/navigation';
import { getSeasonDisplayName } from '@/shared/utils/season-name';

interface SeasonSelectorProps {
  seasons: Season[];
  selectedSeasonId?: string;
  onSelectSeason: (season: Season) => void;
}

function SeasonSelector({ seasons, selectedSeasonId, onSelectSeason }: SeasonSelectorProps) {
  const { t } = useTranslation();
  const { navigateToRelated, hasRelatedContent } = useRelatedContent();
  // The initial season is chosen by the parent: selecting one here would overwrite the season
  // requested by the navigation (continue watching, back from the player) before it is applied
  const sortedSeasons = useMemo(
    () => seasons.toSorted((a, b) => a.seasonNumber - b.seasonNumber),
    [seasons],
  );

  // The list follows the season the arrows are on, not only the selected one
  const [focusedSeasonId, setFocusedSeasonId] = useState<string>();

  // A mouse wheel only scrolls vertically on its own
  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const list = event.currentTarget.firstElementChild;
    if (list && Math.abs(event.deltaY) > Math.abs(event.deltaX)) list.scrollLeft += event.deltaY;
  };

  // Nothing to choose: the episodes go down to (almost) the edge of the screen
  if (seasons.length === 1) return <div className="h-[1dvh] shrink-0" />;

  return (
    <div className="z-10 h-[7dvh] w-full min-w-0 shrink-0 py-[1dvh]" onWheel={handleWheel}>
      {seasons.length > 1 && (
        <NavigationScrollView
          className="gap-5 z-10 w-full"
          direction="horizontal"
          scrollMode="center"
          focusedElementId={focusedSeasonId ?? selectedSeasonId}
          preferredChildFocusKey={selectedSeasonId}
          isRestoringFocus={false}
        >
          {sortedSeasons.map((season) => (
            <NavigationButton
              variant="ghost"
              key={season.id}
              customKey={season.id}
              text={getSeasonDisplayName(season, t)}
              selected={selectedSeasonId === season.id}
              selectedBackgroundColor="rgb(255 255 255 / 0.15)"
              className={`shrink-0 ${selectedSeasonId === season.id ? 'color-app-color' : ''}`}
              // The last thing on the screen: going down from here opens the related content
              onArrowPress={(direction) => {
                if (direction === 'down' && hasRelatedContent) {
                  navigateToRelated();
                  return false;
                }
                return true;
              }}
              onFocus={() => setFocusedSeasonId(season.id)}
              onBlur={() => setFocusedSeasonId(undefined)}
              onClick={() => onSelectSeason(season)}
            />
          ))}
        </NavigationScrollView>
      )}
    </div>
  );
}

export default memo(SeasonSelector);
