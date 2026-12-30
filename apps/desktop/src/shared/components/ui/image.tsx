import { useEffect, useRef, useState } from 'react';
import { useFreshImage } from '@/shared/images/image-freshness';
import { isImageLoaded, markImageLoaded } from '@/shared/images/image-preload';
import { useImagesRevision } from '@/shared/images/image-revision';
import { getImageSrc, type TmdbImageSize } from '@/shared/images/image-source';
import { Skeleton } from './skeleton';

/** Images start loading when they are this close to being on screen. */
const LOAD_AHEAD_MARGIN = '50%';

interface ImageProps {
  url?: string;
  src?: string;
  fallbackSrc?: string;
  alt?: string;
  aspectRatio?: string;
  width?: string;
  height?: string;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  /** Size of TMDB images; server images are resized to the same width. */
  tmdbSize?: TmdbImageSize;
  /** Server images with transparency (logos) are not resized. */
  transparent?: boolean;
  /** Placeholder while loading. Disable it for images with transparency, where it shows through. */
  showSkeleton?: boolean;
  /**
   * The same picture from another address, already loaded (the one of the card that opened the page):
   * it is shown, instead of the placeholder, until this one is there to cover it.
   */
  standInSrc?: string;
  /** Requests the image right away, without waiting for it to be on screen. */
  eager?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

const Image: React.FC<ImageProps> = ({
  url,
  src,
  fallbackSrc,
  alt,
  aspectRatio = '2/3',
  width,
  height,
  style,
  objectFit = 'cover',
  tmdbSize = 'original',
  transparent = false,
  showSkeleton = true,
  standInSrc,
  eager = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  useImagesRevision();
  const requestedSrc = url ? getImageSrc(url, { tmdbSize, transparent }) : (src ?? fallbackSrc);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const [hasBeenInView, setHasBeenInView] = useState(eager);

  const imageSrc = [requestedSrc, fallbackSrc].find(
    (candidate) => !!candidate && !failedSources.includes(candidate),
  );
  const hasError = !imageSrc && failedSources.length > 0;
  // Already loaded before (or preloaded): shown right away, without placeholder nor fade
  const wasLoaded = isImageLoaded(imageSrc);
  const isLoading = !hasError && !wasLoaded && loadedSrc !== imageSrc;
  const isInView = eager || wasLoaded || hasBeenInView;
  useFreshImage(isInView ? imageSrc : undefined);

  useEffect(() => {
    if (isInView) {
      setHasBeenInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setHasBeenInView(true);
      },
      { rootMargin: LOAD_AHEAD_MARGIN },
    );
    if (containerRef.current) observer.observe(containerRef.current);

    return () => observer.disconnect();
  }, [isInView]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden ${className} transition-all duration-500 ease-in-out`}
      style={{
        width,
        height,
        aspectRatio,
      }}
    >
      {standInSrc && (
        <img
          src={standInSrc}
          alt=""
          aria-hidden
          decoding="sync"
          className={`absolute inset-0 h-full w-full object-${objectFit}`}
          style={style}
        />
      )}

      {showSkeleton && isLoading && !standInSrc && (
        <div className="appear-delayed absolute inset-0 rounded-[inherit]">
          <Skeleton className="h-full w-full rounded-[inherit]" />
        </div>
      )}

      {isInView && imageSrc && (
        <img
          key={imageSrc}
          src={imageSrc}
          alt={alt}
          onLoad={() => {
            markImageLoaded(imageSrc);
            setLoadedSrc(imageSrc);
          }}
          onError={() => setFailedSources((failed) => [...failed, imageSrc])}
          className={`${standInSrc ? 'relative ' : ''}h-full w-full object-${objectFit} ${wasLoaded ? '' : 'transition-opacity duration-300'} ${isLoading ? 'opacity-0' : 'opacity-100'}`}
          style={style}
        />
      )}

      {/* Fallback when every image fails */}
      {hasError && !standInSrc && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-700 text-gray-200">
          {/** biome-ignore lint/a11y/noSvgWithoutTitle: <This is just a fallback> */}
          <svg className="size-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
      )}
    </div>
  );
};

export default Image;
