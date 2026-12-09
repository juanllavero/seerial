import { type ContinueWatchingVideoDTO, formatDate, formatTimeForView } from '@seerial/domain';
import type { TFunction } from 'i18next';

/** Episode, date and duration shown under the title of the selected card. */
export function getSelectedInfoItems(
  selectedElement: ContinueWatchingVideoDTO | null,
  t: TFunction,
) {
  if (!selectedElement) {
    return [];
  }

  const episodeCode = selectedElement.episodeNumber
    ? `${t('seasonLetter')}${selectedElement.seasonNumber}${t('episodeLetter')}${selectedElement.episodeNumber}`
    : undefined;
  const releaseDate = selectedElement.episodeId
    ? formatDate(selectedElement.date ?? '')
    : selectedElement.date.split('-')[0];

  // Total length, as on the details page (minutes); the remaining time is the progress circle
  const duration = selectedElement.duration > 0 ? formatTimeForView(selectedElement.duration) : '';

  return [episodeCode, releaseDate, duration].filter(Boolean) as string[];
}
