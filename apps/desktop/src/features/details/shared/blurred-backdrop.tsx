import { memo, useEffect, useRef } from 'react';
import { useImagesRevision } from '@/shared/images/image-revision';
import { getImageSrc } from '@/shared/images/image-source';

/** The blurred copy is this small: stretched to the screen it is already soft. */
const CANVAS_WIDTH = 160;
/**
 * Radius, in pixels of the canvas, and passes of the blur: together, close to a gaussian one. Each
 * pixel of the canvas is about twelve on a screen of 1920.
 */
const BLUR_RADIUS = 2;
const BLUR_PASSES = 3;
/** How far the edges of the buffers, where the blur fades out, reach inwards. */
const PADDING = BLUR_RADIUS * BLUR_PASSES;

/** Draws `source` on `target` as the average of copies of it shifted along one axis. */
function averageShifted(
  source: HTMLCanvasElement,
  target: HTMLCanvasElement,
  stepX: number,
  stepY: number,
): void {
  const context = target.getContext('2d');
  if (!context) return;

  for (let copy = 0; copy <= BLUR_RADIUS * 2; copy++) {
    // Running average: every copy drawn so far weighs the same
    context.globalAlpha = 1 / (copy + 1);
    const offset = copy - BLUR_RADIUS;
    context.drawImage(source, offset * stepX, offset * stepY);
  }
}

/**
 * The `filter` of the canvas is not there in WebKit (macOS), and shrinking the picture to blur it
 * looks blocky, so the blur is made by drawing: the same in every engine, and it never reads the
 * pixels, which a picture of another origin does not allow.
 */
function drawBlurred(canvas: HTMLCanvasElement, image: HTMLImageElement): void {
  const createBuffer = () => {
    const buffer = document.createElement('canvas');
    buffer.width = canvas.width + PADDING * 2;
    buffer.height = canvas.height + PADDING * 2;
    return buffer;
  };
  const picture = createBuffer();
  const horizontal = createBuffer();

  // Fitted as `object-fit: cover`
  const scale = Math.max(picture.width / image.naturalWidth, picture.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  picture
    .getContext('2d')
    ?.drawImage(image, (picture.width - width) / 2, (picture.height - height) / 2, width, height);

  for (let pass = 0; pass < BLUR_PASSES; pass++) {
    averageShifted(picture, horizontal, 1, 0);
    averageShifted(horizontal, picture, 0, 1);
  }

  canvas.getContext('2d')?.drawImage(picture, -PADDING, -PADDING);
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
  useImagesRevision();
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
