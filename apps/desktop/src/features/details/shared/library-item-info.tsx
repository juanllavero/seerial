import type { ItemType, LibraryItem } from '@seerial/domain';
import type { TFunction } from 'i18next';
import ImdbLogo from '@/shared/components/details/imdb-logo';

const formatScore = (score: number) => score.toFixed(1).replace('.', ',');

/** The score with the logo of where it comes from. */
function getScore({ details }: LibraryItem): React.ReactNode {
  const isImdb = !!details?.imdbScore && details.imdbScore !== -1;
  const score = isImdb ? details.imdbScore : details?.score;
  if (!score) return undefined;

  return (
    <div className="flex items-center gap-[1dvh]">
      {formatScore(score)}
      {isImdb ? (
        <ImdbLogo />
      ) : (
        <img src="/svg/themoviedb.svg" alt="The Movie Database Logo" className="max-h-[2dvh]" />
      )}
    </div>
  );
}

/** What is known of an item of a collection without asking for anything else. */
export function getLibraryItemInfo(item: LibraryItem, itemType: ItemType, t: TFunction) {
  const { details } = item;
  const isAlbum = itemType === 'album';

  return {
    title: item.title,
    facts: [
      item.years || details?.year?.slice(0, 4),
      details?.genres,
      isAlbum ? t('songCount', { count: item.numberOfItems }) : getScore(item),
    ],
    hasDolbyAtmos: isAlbum && !!item.hasDolbyAtmos,
    audioQuality: isAlbum ? item.audioQuality : undefined,
    note: item.watched && !isAlbum ? t('watched') : undefined,
    description: details?.description,
  };
}
