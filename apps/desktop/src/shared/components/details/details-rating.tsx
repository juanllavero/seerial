import type { DetailsData } from '@seerial/domain';
import FlexBox from '@/shared/components/ui/flex-box';
import Tertiary from '../text/tertiary';
import ImdbLogo from './imdb-logo';

interface DetailsRatingProps {
  details: DetailsData | undefined;
}

/** One decimal, with a comma. */
function formatScore(score: number): string {
  return score.toFixed(1).replace('.', ',');
}

function DetailsRating({ details }: DetailsRatingProps) {
  if (details?.imdbScore && details.imdbScore !== -1) {
    return (
      <FlexBox align="center" className="space-x-3">
        <Tertiary>{formatScore(details.imdbScore)}</Tertiary>
        <ImdbLogo />
      </FlexBox>
    );
  }

  if (details?.score) {
    return (
      <FlexBox align="center" className="space-x-3">
        <Tertiary>{formatScore(details.score)}</Tertiary>
        <img src="/svg/themoviedb.svg" alt="The Movie Database Logo" className="max-h-[2vh]" />
      </FlexBox>
    );
  }

  return null;
}

export default DetailsRating;
