import type { DetailsData } from '@seerial/domain';
import { useTranslation } from 'react-i18next';
import { TransitionReveal } from '@/shared/transitions/scene-reveal';
import { useScene } from '@/shared/transitions/scene-context';
import Subtitle from '../text/subtitle';
import Title from '../text/title';
import AlignedImage from './aligned-image';

interface DetailsHeaderProps {
  details: DetailsData | undefined;
  subtitle?: string;
  /** Compact logo of this height, with only a bottom margin. By default, the large one of details. */
  logoHeight?: string;
}

function DetailsHeader({ details, subtitle, logoHeight }: DetailsHeaderProps) {
  const { t } = useTranslation();
  const scene = useScene();

  const hasLogo = !!details?.logoSrc && details.logoSrc !== '';
  const hasSubtitle = !!(subtitle || details?.subtitle);
  const isHome = scene?.mode === 'home';
  // In the scene a title that the home shows as text (a series) leaves for its logo; a movie with
  // a logo shows it in both, and only changes its size
  const homeShowsTitle = !!scene && !scene.homeShowsLogo;
  const titleClassName = `leading-none ${hasSubtitle ? '' : 'mb-5'}`;

  return (
    <>
      {details?.tagline && details.tagline !== '' ? (
        <TransitionReveal>
          <span className="block text-[1.5vh] italic">{details.tagline}</span>
        </TransitionReveal>
      ) : (
        <span className="text-[1.5vh] italic" />
      )}

      {homeShowsTitle && (
        <TransitionReveal open={isHome || !hasLogo}>
          <Title className={titleClassName}>{details?.title}</Title>
        </TransitionReveal>
      )}

      {hasLogo ? (
        <TransitionReveal fullWidth open={!(homeShowsTitle && isHome)}>
          <AlignedImage
            className={
              logoHeight
                ? 'shrink-0 mb-[calc(1.5dvh+0.75rem)] transition-[margin] duration-500'
                : 'my-3 transition-[margin] duration-500'
            }
            height={logoHeight}
            imageUrl={details?.logoSrc ?? ''}
          />
        </TransitionReveal>
      ) : (
        !homeShowsTitle && <Title className={titleClassName}>{details?.title}</Title>
      )}

      {hasSubtitle && <Subtitle>{subtitle || details?.subtitle}</Subtitle>}

      {details?.createdBy ? (
        <TransitionReveal>
          <span className="block text-[1.5vh] italic pb-5">{`${t('createdBy')} ${details.createdBy}`}</span>
        </TransitionReveal>
      ) : details?.directedBy ? (
        <TransitionReveal>
          <span className="block text-[1.5vh] italic pb-5">{`${t('directedBy')} ${details.directedBy}`}</span>
        </TransitionReveal>
      ) : null}
    </>
  );
}

export default DetailsHeader;
