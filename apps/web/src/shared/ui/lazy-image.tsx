import { useWebSocketStore } from '@seerial/stores';
import { useEffect, useReducer, useRef } from 'react';
import { localImageUrl } from '../lib/local-image-url';
import { Skeleton } from './skeleton';

/**
 * Valid TMDB CDN image size tokens.
 * Posters:   w92 | w154 | w185 | w342 | w500 | w780 | original
 * Backdrops: w300 | w780 | w1280 | original
 * Logos:     w45 | w92 | w154 | w185 | w300 | w500 | original
 * Stills:    w92 | w185 | w300 | original
 */
type TmdbImageSize =
  | 'w45'
  | 'w92'
  | 'w154'
  | 'w185'
  | 'w300'
  | 'w342'
  | 'w500'
  | 'w780'
  | 'w1280'
  | 'original';

interface ImageProps {
  url?: string;
  src?: string;
  fallbackSrc?: string;
  alt?: string;
  aspectRatio?: string;
  width?: string | number;
  height?: string | number;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
  /** Controls the TMDB CDN size used for remote TMDB URLs. Defaults to 'w500'. */
  tmdbSize?: TmdbImageSize;
  /** Width in pixels asked to the server for the images it stores. Defaults to 500 (cards). */
  requestWidth?: number;
  style?: React.CSSProperties;
  className?: string;
}

interface ImageState {
  imageSrc: string | undefined;
  isLoading: boolean;
  hasError: boolean;
  isInView: boolean;
}

type ImageAction =
  | { type: 'reset-source'; directImageSrc: string | undefined }
  | { type: 'apply-fallback'; fallbackSrc: string }
  | { type: 'mark-loaded' }
  | { type: 'mark-error' }
  | { type: 'enter-view' };

const INITIAL_IMAGE_STATE: ImageState = {
  imageSrc: undefined,
  isLoading: true,
  hasError: false,
  isInView: false,
};

function imageReducer(state: ImageState, action: ImageAction): ImageState {
  switch (action.type) {
    case 'reset-source':
      return {
        ...state,
        imageSrc: action.directImageSrc,
        isLoading: true,
        hasError: false,
      };
    case 'apply-fallback':
      return {
        ...state,
        imageSrc: action.fallbackSrc,
      };
    case 'mark-loaded':
      return {
        ...state,
        isLoading: false,
      };
    case 'mark-error':
      return {
        ...state,
        hasError: true,
        isLoading: false,
      };
    case 'enter-view':
      return {
        ...state,
        isInView: true,
      };
    default:
      return state;
  }
}

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/';

/**
 * Replaces the size segment of a TMDB image URL with the requested size.
 * Defaults to w500, which is appropriate for card thumbnails. Serving "original"
 * (up to ~2000px) in a small card forces the browser to downscale by 10x+,
 * causing visible aliasing on fine details.
 */
function optimizeTmdbUrl(url: string, size: TmdbImageSize = 'w500'): string {
  if (!url.startsWith(TMDB_IMAGE_BASE)) return url;
  const afterBase = url.slice(TMDB_IMAGE_BASE.length);
  const slashIdx = afterBase.indexOf('/');
  if (slashIdx === -1) return url;
  return `${TMDB_IMAGE_BASE}${size}${afterBase.slice(slashIdx)}`;
}

const LazyImage: React.FC<ImageProps> = ({
  url,
  src,
  fallbackSrc,
  alt,
  aspectRatio = '2/3',
  width,
  height,
  style,
  objectFit = 'cover',
  tmdbSize = 'w500',
  requestWidth = 500,
  className = '',
}) => {
  const imagesChangedAt = useWebSocketStore((state) => state.imagesChangedAt);
  const isRemoteUrl = !!url?.startsWith('http');
  // Static assets bundled with the client (e.g. /img/fileNotFound.jpg) are not server files
  const isPublicAsset = !!url?.startsWith('/img/');
  const directImageSrc = url
    ? isRemoteUrl
      ? optimizeTmdbUrl(url, tmdbSize)
      : isPublicAsset
        ? url
        : localImageUrl(url, requestWidth, imagesChangedAt)
    : (src ?? fallbackSrc);
  const containerRef = useRef<HTMLDivElement>(null);

  const [imageState, dispatchImageState] = useReducer(imageReducer, {
    ...INITIAL_IMAGE_STATE,
    imageSrc: directImageSrc,
  });
  const { imageSrc, isLoading, hasError, isInView } = imageState;

  // Reset image state when the source changes.
  useEffect(() => {
    dispatchImageState({ type: 'reset-source', directImageSrc });
  }, [directImageSrc]);

  // Intersection Observer for lazy loading
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            dispatchImageState({ type: 'enter-view' });
            observer.disconnect();
          }
        });
      },
      // Loaded a bit before it is scrolled into view
      { rootMargin: '400px' },
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const handleImageLoad = () => {
    dispatchImageState({ type: 'mark-loaded' });
  };

  const handleImageError = () => {
    if (fallbackSrc && imageSrc !== fallbackSrc) {
      dispatchImageState({ type: 'apply-fallback', fallbackSrc });
    } else {
      dispatchImageState({ type: 'mark-error' });
    }
  };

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
      {isLoading && <Skeleton className="absolute inset-0 h-full w-full" />}

      {isInView && imageSrc && !hasError && (
        <img
          src={imageSrc}
          alt={alt}
          decoding="async"
          onLoad={handleImageLoad}
          onError={handleImageError}
          className={`h-full w-full object-${objectFit} transition-opacity duration-300 ${isLoading ? 'opacity-0' : 'opacity-100'} `}
          style={style}
        />
      )}

      {/* Fallback when every image fails */}
      {!isLoading && hasError && (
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

export default LazyImage;
