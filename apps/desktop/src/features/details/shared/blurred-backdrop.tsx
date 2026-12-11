import { memo, useEffect, useRef } from 'react';
import { getImageSrc } from '@/shared/images/image-source';

/** The blurred copy is this small: stretched to the screen it is already soft. */
const CANVAS_WIDTH = 160;
/** In pixels of the canvas: about twelve times more on a screen of 1920. */
const BLUR_PX = 2;
/** Without `filter` in the canvas (WebKit) the picture is blurred by going through this size. */
const FALLBACK_WIDTH = 24;

function drawBlurred(canvas: HTMLCanvasElement, image: HTMLImageElement): void {
  const context = canvas.getContext('2d');
  if (!context) return;

  const { width, height } = canvas;
  // Fitted as `object-fit: cover`, and past the edges: a blur fades out at them
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawnWidth = image.naturalWidth * scale + BLUR_PX * 4;
  const drawnHeight = image.naturalHeight * scale + BLUR_PX * 4;
  const x = (width - drawnWidth) / 2;
  const y = (height - drawnHeight) / 2;

  if ('filter' in context) {
    context.filter = `blur(${BLUR_PX}px)`;
    context.drawImage(image, x, y, drawnWidth, drawnHeight);
    return;
  }

  const small = document.createElement('canvas');
  small.width = FALLBACK_WIDTH;
  small.height = Math.round((FALLBACK_WIDTH * height) / width);
  small.getContext('2d')?.drawImage(image, 0, 0, small.width, small.height);
  (context as CanvasRenderingContext2D).imageSmoothingQuality = 'high';
  (context as CanvasRenderingContext2D).drawImage(small, 0, 0, width, height);
}

interface BlurredBackdropProps {
  /** Background of the details. Without it there are only colors, which have nothing to blur. */
  imageSrc: string | undefined;
  visible: boolean;
  transition: string;
}

/**
 * The background of the details, heavily blurred. A `filter` or a `backdrop-filter` over the page
 * would be worked out again at every frame of whatever moves on top; this is blurred once, in a
 * tiny canvas, and only its opacity changes. It also covers the theme video while it is shown.
 */
function BlurredBackdrop({ imageSrc, visible, transition }: BlurredBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const source = getImageSrc(imageSrc || undefined, { tmdbSize: 'w300' });

  // Ready before it is asked for
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;

    const image = new Image();
    image.onload = () => {
      canvas.width = CANVAS_WIDTH;
      canvas.height = Math.round((CANVAS_WIDTH * window.innerHeight) / window.innerWidth);
      drawBlurred(canvas, image);
    };
    image.src = source;
    return () => {
      image.onload = null;
    };
  }, [source]);

  if (!source) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[5] bg-black"
      style={{ opacity: visible ? 1 : 0, transition: `opacity ${transition}` }}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      <div className="absolute inset-0 bg-black/70" />
    </div>
  );
}

export default memo(BlurredBackdrop);
