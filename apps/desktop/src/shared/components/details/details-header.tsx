import type { DetailsData } from '@seerial/domain';
import { useTranslation } from 'react-i18next';
import { useLingering } from '@/shared/hooks/use-lingering';
import { useScene } from '@/shared/transitions/scene-context';
import { TransitionReveal } from '@/shared/transitions/scene-reveal';
import MarqueeText from '../text/marquee-text';
import Subtitle from '../text/subtitle';
import Title from '../text/title';
import AlignedImage from './aligned-image';
import { OVER_VIDEO_MAX_WIDTH } from './video-layout';

interface DetailsHeaderProps {
  details: DetailsData | undefined;
  subtitle?: string;
  /** Compact logo of this height, with only a bottom margin. By default, the large one of details. */
  logoHeight?: string;
  /** Tallest the large logo can be: what the rest of the page leaves for it. */
  logoMaxHeight?: string;
  isVideoPlaying?: boolean;
}

function DetailsHeader({
  details,
  subtitle,
  logoHeight,
  logoMaxHeight,
  isVideoPlaying = false,
}: DetailsHeaderProps) {
  const { t } = useTranslation();
  const scene = useScene();
  // Kept while the title widens again after the video
  const isSubtitleNarrow = useLingering(isVideoPlaying, 500);

  const hasLogo = !!details?.logoSrc && details.logoSrc !== '';
  const hasSubtitle = !!(subtitle || details?.subtitle);
  const isHome = scene?.mode === 'home';
  // In the scene a title that the home shows as text (a series) leaves for its logo; a movie with
  // a logo shows it in both, and only changes its size
  const homeShowsTitle = !!scene && !scene.homeShowsLogo;
  const titleClassName = `leading-none transition-[max-width] duration-500 ease-in-out ${hasSubtitle ? '' : 'mb-5'}`;
  const titleStyle = { maxWidth: isVideoPlaying ? OVER_VIDEO_MAX_WIDTH : '100%' };
  // A compact logo with a subtitle gives it its line, so both take what the logo alone does
  const isCompactWithSubtitle = !!logoHeight && hasSubtitle;
  const creditsLine = details?.createdBy
    ? `${t('createdBy')} ${details.createdBy}`
    : details?.directedBy
      ? `${t('directedBy')} ${details.directedBy}`
      : undefined;

  return (
    <>
      {creditsLine ? (
        <TransitionReveal>
          <span className="block pb-[1.2dvh] text-[1.6vh] italic">{creditsLine}</span>
        </TransitionReveal>
      ) : (
        <span className="text-[1.5vh] italic" />
      )}

      {homeShowsTitle && (
        <TransitionReveal open={isHome || !hasLogo}>
          <Title className={titleClassName} style={titleStyle}>
            {details?.title}
          </Title>
        </TransitionReveal>
      )}

      {hasLogo ? (
        <TransitionReveal fullWidth open={!(homeShowsTitle && isHome)}>
          <AlignedImage
            className={`transition-[margin] duration-500 ${
              logoHeight
                ? isCompactWithSubtitle
                  ? 'shrink-0'
                  : 'shrink-0 mb-[calc(1.5dvh+0.75rem)]'
                : hasSubtitle
                  ? 'my-3'
                  : // Right over the info (a movie): the same space as in the home
                    'mt-3 mb-[calc(1.5dvh+0.75rem)]'
            }`}
            height={isCompactWithSubtitle ? `calc(${logoHeight} - 4.5dvh)` : logoHeight}
            maxHeight={logoMaxHeight}
            maxWidth={isVideoPlaying ? OVER_VIDEO_MAX_WIDTH : undefined}
            imageUrl={details?.logoSrc ?? ''}
          />
        </TransitionReveal>
      ) : (
        !homeShowsTitle && (
          <Title className={titleClassName} style={titleStyle}>
            {details?.title}
          </Title>
        )
      )}

      {hasSubtitle && (
        <div
          className="w-full transition-[max-width] duration-500 ease-in-out"
          style={titleStyle}
        >
          {isSubtitleNarrow ? (
            // On one line: a title that does not fit scrolls
            <MarqueeText
              text={subtitle || details?.subtitle || ''}
              className="pb-3 font-bold text-[4vh] text-neutral-200"
            />
          ) : (
            <Subtitle className="block">{subtitle || details?.subtitle}</Subtitle>
          )}
        </div>
      )}
    </>
  );
}

export default DetailsHeader;
