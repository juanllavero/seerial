import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Romanized } from '@/shared/components/text';
import Image from '@/shared/components/ui/image';
import type { NextVideo } from '../hooks/use-next-video';

interface NextVideoCardProps {
  next: NextVideo;
  visible: boolean;
  fallbackImageSrc?: string;
  onPlay: () => void;
}

/** Card in the top right corner that starts the next episode or video. */
function NextVideoCard({ next, visible, fallbackImageSrc, onPlay }: NextVideoCardProps) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={onPlay}
      aria-hidden={!visible}
      className="liquid-glass group fixed top-[8dvh] right-[4dvh] z-80 flex w-[44dvh] items-center gap-[1.6dvh] rounded-[2dvh] p-[1.2dvh] text-left transition-all duration-500 ease-out hover:[--glass-fill:rgb(60_60_66/0.8)]"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(-1.5dvh)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <div className="relative aspect-video w-[18dvh] shrink-0 overflow-hidden rounded-[1.1dvh] bg-black/40">
        <Image
          url={next.video.imgSrc || fallbackImageSrc}
          fallbackSrc="/img/Default_video_thumbnail.jpg"
          alt={next.title}
          aspectRatio="16/9"
          width="100%"
          height="100%"
          tmdbSize="w500"
          showSkeleton={false}
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-90 transition-opacity group-hover:opacity-100">
          <svg viewBox="0 0 24 24" className="h-[3.4dvh] w-[3.4dvh] fill-white" aria-hidden="true">
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-[0.4dvh]">
        <span className="text-[1.4dvh] font-semibold uppercase tracking-wide text-white/75">
          {t(next.headingKey)}
        </span>
        <span className="line-clamp-2 text-[1.9dvh] leading-snug font-bold text-white">
          <Romanized text={next.title} />
        </span>
        <span className="text-[1.5dvh] font-medium text-white/70">{next.label}</span>
        <span className="text-[1.3dvh] text-white/65">{t('nextEpisodeHint')}</span>
      </div>
    </button>
  );
}

export default memo(NextVideoCard);
