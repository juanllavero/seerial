import { getSignedVideoStreamUrlPassthrough } from '@seerial/api';
import { useServerStore } from '@seerial/stores';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getSignedUrlFileIdentity } from '@/shared/utils/signed-url-identity';
import DetailsBackgroundAudioPlayer from './details-background-audio-player';
import DetailsVideoAmbient from './details-video-ambient';
import { edgeFadeMask } from './edge-fade-mask';
import './details-background-video-player.css';

export const VIDEO_REVEAL_DELAY_MS = 1250;
const VIDEO_FADE_OUT_MS = 900;

/** The most of the screen width a video takes when it does not fill it. */
const MAX_VIDEO_WIDTH_VW = (2 / 3) * 100;

/**
 * The same short fade on the four edges (in % of the video), so a symmetrical picture (the frame of
 * a menu, for example) stays so. They melt into the ambient light behind, which has their colours.
 */
const VIDEO_FADE: React.CSSProperties = edgeFadeMask(7, 6);

/** Size of the video on the page: whole in a part of it, or covering it. */
function getVideoStyle(aspectRatio: number, isFullScreen: boolean): React.CSSProperties {
  if (isFullScreen) return { aspectRatio, width: `max(100vw, ${aspectRatio * 100}vh)` };
  // A narrow one (4:3 and the like) stops before, at the height of the screen
  return { aspectRatio, width: `min(${MAX_VIDEO_WIDTH_VW}vw, ${aspectRatio * 100}vh)` };
}

/**
 * Out of the page, a video keeps its download and its decoder until the garbage collector gets to it.
 * The webview opens 6 connections per server at most, so a few titles later there was none left.
 */
function releaseVideo(video: HTMLVideoElement): void {
  video.pause();
  video.removeAttribute('src');
  video.load();
}

interface DetailsBackgroundVideoPlayerProps {
  localId: string;
  onEnded?: () => void;
  /** It fades out, stopped at its last frame, and its sound is over. */
  hasEnded?: boolean;
  onUnavailable?: () => void;
  onVisibilityChange?: (isVisible: boolean) => void;
  /** Covers the screen (what does not fit is cut), with no fade nor ambient light. */
  isFullScreen?: boolean;
}

function DetailsBackgroundVideoPlayer({
  localId,
  onEnded,
  hasEnded = false,
  onUnavailable,
  onVisibilityChange,
  isFullScreen = false,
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

  // Each source has its own element (see its key), so this never empties the one that comes next
  useEffect(() => {
    const video = videoRef.current;
    if (!videoSrc || !video) return;
    return () => releaseVideo(video);
  }, [videoSrc]);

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
    clearRevealTimer();
    onVisibilityChange?.(false);
    onEnded?.();
  }, [clearRevealTimer, onEnded, onVisibilityChange]);

  const handleError = useCallback(() => {
    onVisibilityChange?.(false);
    if (!isDisposedRef.current) onUnavailable?.();
  }, [onUnavailable, onVisibilityChange]);

  const aspectRatio = pictureAspectRatio ?? fileAspectRatio;
  const videoStyle = getVideoStyle(aspectRatio ?? 1, isFullScreen);

  if (!videoSrc) return null;

  return (
    <div
      style={{
        opacity: hasEnded ? 0 : 1,
        transition: `opacity ${VIDEO_FADE_OUT_MS}ms ease-in-out`,
      }}
    >
      {aspectRatio && !isFullScreen && (
        <DetailsVideoAmbient videoRef={videoRef} boxStyle={videoStyle} />
      )}
      <div
        className={`fixed top-0 right-0 z-0 pointer-events-none ${
          isFullScreen ? 'bottom-0 left-0 flex items-center justify-center overflow-hidden' : ''
        }`}
        // Placed once its shape is known, so it never jumps from one layout to the other
        style={{ visibility: aspectRatio ? 'visible' : 'hidden' }}
      >
        {/** biome-ignore lint/a11y/useMediaCaption: background decorative video, no captions needed */}
        <video
          key={videoSrc}
          ref={videoRef}
          src={videoSrc}
          autoPlay
          // The sound goes through mpv (see below)
          muted
          playsInline
          className="max-w-none shrink-0 object-cover"
          style={isFullScreen ? videoStyle : { ...videoStyle, ...VIDEO_FADE }}
          onLoadedMetadata={handleLoadedMetadata}
          onCanPlay={handleCanPlay}
          onEnded={handleEnded}
          onError={handleError}
        />
      </div>
      {/* Sound: the webview cannot output it while mpv holds the device in exclusive mode */}
      {!hasEnded && (
        <DetailsBackgroundAudioPlayer localId={localId} source="themeVideo" videoRef={videoRef} />
      )}
      {/* Fine grain over the picture and its fade: it hides the colour steps of dark gradients */}
      {aspectRatio && <div className="video-grain fixed inset-0 z-0 pointer-events-none" />}
    </div>
  );
}

export default DetailsBackgroundVideoPlayer;
