import type { Season } from '@seerial/domain';
import { memo, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavigationButton, NavigationScrollView } from '@/shared/components/navigation';
import Tertiary from '@/shared/components/text/tertiary';
import { getSeasonDisplayName } from '@/shared/utils/season-name';

interface SeasonSelectorProps {
  seasons: Season[];
  selectedSeasonId?: string;
  onSelectSeason: (season: Season) => void;
}

function SeasonSelector({ seasons, selectedSeasonId, onSelectSeason }: SeasonSelectorProps) {
  const { t } = useTranslation();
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

  // Nothing to choose
  if (seasons.length === 1) return null;

  // White on the white pill of the focus would not be seen
  const getTextColor = (seasonId: string) => {
    if (focusedSeasonId === seasonId) return 'black';
    return selectedSeasonId === seasonId ? 'white' : 'rgb(255 255 255 / 0.55)';
  };

  return (
    <div className="z-10 w-full min-w-0 shrink-0" onWheel={handleWheel}>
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
              className="shrink-0 px-6"
              onFocus={() => setFocusedSeasonId(season.id)}
              onBlur={() => setFocusedSeasonId(undefined)}
              onClick={() => onSelectSeason(season)}
            >
              <span
                className={`border-b-2 pb-1 ${
                  selectedSeasonId === season.id ? 'border-white' : 'border-transparent'
                }`}
              >
                <Tertiary
                  className="uppercase font-semibold!"
                  style={{ color: getTextColor(season.id) }}
                >
                  {getSeasonDisplayName(season, t)}
                </Tertiary>
              </span>
            </NavigationButton>
          ))}
        </NavigationScrollView>
      )}
    </div>
  );
}

export default memo(SeasonSelector);
