import { getSignedVideoStreamUrlPassthrough } from '@seerial/api';
import { useServerStore } from '@seerial/stores';
import { useCallback, useEffect, useRef, useState } from 'react';
import DetailsBackgroundAudioPlayer from './details-background-audio-player';
import { getSignedUrlFileIdentity } from '@/shared/utils/signed-url-identity';
import './details-background-video-player.css';

const VIDEO_REVEAL_DELAY_MS = 1250;

/** From this ratio on a video is wide: 16:9 (with some margin for odd encodes) and ultrawide. */
const MIN_WIDE_ASPECT_RATIO = 1.7;

/** The fade starts a bit inside the video, so its edge is never drawn, and ends here (in %). */
const FADE_START = 2;
const FADE_END = 60;
const FADE_STEPS = 24;

/**
 * Wide videos sit in the top right corner and melt into the background colour on their left and
 * bottom edges. Many stops along an S curve: with a few of them, each change of slope shows as a line.
 */
const fadeFrom = (side: 'left' | 'bottom') => {
  const stops = Array.from({ length: FADE_STEPS + 1 }, (_, step) => {
    const progress = step / FADE_STEPS;
    const alpha = progress * progress * (3 - 2 * progress);
    const position = FADE_START + (FADE_END - FADE_START) * progress;
    return `rgb(0 0 0 / ${(alpha * 100).toFixed(2)}%) ${position.toFixed(2)}%`;
  });
  return `linear-gradient(to ${side === 'left' ? 'right' : 'top'}, ${stops.join(', ')})`;
};

const WIDE_VIDEO_STYLE: React.CSSProperties = {
  maskImage: `${fadeFrom('left')}, ${fadeFrom('bottom')}`,
  maskComposite: 'intersect',
  WebkitMaskImage: `${fadeFrom('left')}, ${fadeFrom('bottom')}`,
  WebkitMaskComposite: 'source-in',
};

/** Other videos (4:3 and the like) take the whole height of the screen. */
const TALL_VIDEO_MASK = 'radial-gradient(circle at 80% 50%, black 10%, transparent 90%)';
const TALL_VIDEO_STYLE: React.CSSProperties = {
  height: '100vh',
  maskImage: TALL_VIDEO_MASK,
  WebkitMaskImage: TALL_VIDEO_MASK,
};

interface DetailsBackgroundVideoPlayerProps {
  localId: string;
  onEnded?: () => void;
  onUnavailable?: () => void;
  onVisibilityChange?: (isVisible: boolean) => void;
  wideScreenFraction?: number;
}

function DetailsBackgroundVideoPlayer({
  localId,
  onEnded,
  onUnavailable,
  onVisibilityChange,
  wideScreenFraction = 2.2 / 3,
}: DetailsBackgroundVideoPlayerProps) {
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  // Set when the file has black side bars: the picture is shown without them
  const [pictureAspectRatio, setPictureAspectRatio] = useState<number | undefined>(undefined);
  // Otherwise the ratio is that of the file, known once its metadata is loaded
  const [fileAspectRatio, setFileAspectRatio] = useState<number | undefined>(undefined);
  const isDisposedRef = useRef(false);
  const revealTimerRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  // File of the video on screen: another season (localId) with the same file keeps playing it
  const currentFileRef = useRef<string | null>(null);

  // Gone (another title, or the page is leaving) while visible: whoever hides the image behind it
  // must be told, or the image would never come back
  const onVisibilityChangeRef = useRef(onVisibilityChange);
  onVisibilityChangeRef.current = onVisibilityChange;
  useEffect(() => () => onVisibilityChangeRef.current?.(false), []);

  const clearRevealTimer = useCallback(() => {
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    isDisposedRef.current = false;

    if (!localId || !serverUrl) {
      return () => {
        isDisposedRef.current = true;
      };
    }

    getSignedVideoStreamUrlPassthrough({
      filePath: 'none',
      localId,
      expiresIn: '10m',
    })
      .then((signedUrl) => {
        if (isDisposedRef.current || !signedUrl) {
          if (!isDisposedRef.current) onUnavailable?.();
          return;
        }

        const file = getSignedUrlFileIdentity(signedUrl);
        if (file && file === currentFileRef.current) return;

        currentFileRef.current = file;
        const aspect = new URL(signedUrl, 'http://localhost').searchParams.get('aspect');
        setPictureAspectRatio(Number(aspect) || undefined);
        setFileAspectRatio(undefined);
        setVideoSrc(`${serverUrl}${signedUrl}`);
      })
      .catch(() => {
        if (!isDisposedRef.current) onUnavailable?.();
      });

    return () => {
      isDisposedRef.current = true;
      clearRevealTimer();
    };
  }, [clearRevealTimer, localId, onUnavailable, serverUrl]);

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current;
    if (video?.videoWidth && video.videoHeight) {
      setFileAspectRatio(video.videoWidth / video.videoHeight);
    }
  }, []);

  const handleCanPlay = useCallback(() => {
    clearRevealTimer();
    revealTimerRef.current = window.setTimeout(() => {
      if (!isDisposedRef.current) {
        onVisibilityChange?.(true);
      }
    }, VIDEO_REVEAL_DELAY_MS);
  }, [clearRevealTimer, onVisibilityChange]);

  const handleEnded = useCallback(() => {
    onVisibilityChange?.(false);
    onEnded?.();
  }, [onEnded, onVisibilityChange]);

  const handleError = useCallback(() => {
    onVisibilityChange?.(false);
    if (!isDisposedRef.current) onUnavailable?.();
  }, [onUnavailable, onVisibilityChange]);

  const aspectRatio = pictureAspectRatio ?? fileAspectRatio;
  const isWide = (aspectRatio ?? 0) >= MIN_WIDE_ASPECT_RATIO;

  if (!videoSrc) return null;

  return (
    <>
      <div
        className="fixed top-0 right-0 z-0 pointer-events-none"
        style={{
          ...(isWide
            ? { ...WIDE_VIDEO_STYLE, width: `${wideScreenFraction * 100}vw` }
            : TALL_VIDEO_STYLE),
          aspectRatio,
          // Placed once its shape is known, so it never jumps from one layout to the other
          visibility: aspectRatio ? 'visible' : 'hidden',
        }}
      >
        {/** biome-ignore lint/a11y/useMediaCaption: background decorative video, no captions needed */}
        <video
          ref={videoRef}
          src={videoSrc}
          autoPlay
          // The sound goes through mpv (see below)
          muted
          playsInline
          className="h-full w-full object-cover"
          onLoadedMetadata={handleLoadedMetadata}
          onCanPlay={handleCanPlay}
          onEnded={handleEnded}
          onError={handleError}
        />
      </div>
      {/* Sound: the webview cannot output it while mpv holds the device in exclusive mode */}
      <DetailsBackgroundAudioPlayer localId={localId} source="themeVideo" />
      {/* Fine grain over the picture and its fade: it hides the colour steps of dark gradients */}
      {aspectRatio && <div className="video-grain fixed inset-0 z-0 pointer-events-none" />}
    </>
  );
}

export default DetailsBackgroundVideoPlayer;
