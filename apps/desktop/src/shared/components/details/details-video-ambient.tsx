import { type CSSProperties, type RefObject, useEffect, useRef } from 'react';
import { edgeFadeMask, lightFalloff } from './edge-fade-mask';

const DRAW_INTERVAL_MS = 50;
/** How much of each new frame gets in: it softens flashes, but a cut has to be followed at once. */
const FRAME_WEIGHT = 0.6;
/**
 * The frame goes down to a few cells by halves (a bigger step picks some pixels instead of averaging
 * them all, and misses details), and up again doubling. Every smoothed step rounds the light more,
 * so it needs no blur filter, which is costly at the size of the screen.
 */
const LIGHT_SIZE = [32, 18] as const;
const HALVINGS = 3;
const DOUBLINGS = 3;

/**
 * Cells the light goes beyond the video on each side, and at the top and the bottom. They are square
 * in a 16:9 video, so it reaches as far everywhere. The last ones are hardly lit.
 */
const SPREAD = [7, 7] as const;
/**
 * Cells inside the video where the light starts to go out: those where the picture fades. That way
 * both go down as one, with no step where the picture ends.
 */
const FADE_INSIDE = [2.2, 1.1] as const;
const GLOW_SIZE = [LIGHT_SIZE[0] + 2 * SPREAD[0], LIGHT_SIZE[1] + 2 * SPREAD[1]] as const;

/**
 * The cells of the light are exactly over their part of the video, so what is beyond an edge has the
 * colour of that edge at that very point. Out of the video it goes out little by little.
 */
const GLOW_STYLE: CSSProperties = {
  left: `${(-100 * SPREAD[0]) / LIGHT_SIZE[0]}%`,
  top: `${(-100 * SPREAD[1]) / LIGHT_SIZE[1]}%`,
  width: `${(100 * GLOW_SIZE[0]) / LIGHT_SIZE[0]}%`,
  height: `${(100 * GLOW_SIZE[1]) / LIGHT_SIZE[1]}%`,
  maxWidth: 'none',
  ...edgeFadeMask(
    (100 * (SPREAD[0] + FADE_INSIDE[0])) / GLOW_SIZE[0],
    (100 * (SPREAD[1] + FADE_INSIDE[1])) / GLOW_SIZE[1],
    lightFalloff,
  ),
};

function createSurface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  return context;
}

/** Surfaces of a size multiplied by each power of two, in the order given. */
const createScaled = ([width, height]: readonly [number, number], powers: number[]) =>
  powers.map((power) => createSurface(width * 2 ** power, height * 2 ** power));

/** Draws each surface on the next one, resized. Returns the last. */
function drawThrough(source: HTMLCanvasElement, surfaces: CanvasRenderingContext2D[]) {
  let previous = source;
  for (const surface of surfaces) {
    surface.drawImage(previous, 0, 0, surface.canvas.width, surface.canvas.height);
    previous = surface.canvas;
  }
  return previous;
}

function hasNewPicture(video: HTMLVideoElement, isDrawn: boolean): boolean {
  const isLoaded = video.videoWidth > 0 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
  return isLoaded && !(isDrawn && (video.paused || document.hidden));
}

/** The same part of the picture the video shows: `object-cover` leaves out the side bars. */
function drawShownPicture(context: CanvasRenderingContext2D, video: HTMLVideoElement) {
  const { videoWidth, videoHeight } = video;
  const aspect = video.clientWidth / video.clientHeight || 1;
  const width = Math.min(videoWidth, videoHeight * aspect);
  const height = Math.min(videoHeight, videoWidth / aspect);
  const left = (videoWidth - width) / 2;
  const top = (videoHeight - height) / 2;
  context.drawImage(
    video,
    left,
    top,
    width,
    height,
    0,
    0,
    context.canvas.width,
    context.canvas.height,
  );
}

/** [start in the light, its cells, start in the glow, its cells]: an edge, the picture, an edge. */
function getSpans(cells: number, spread: number) {
  return [
    [0, 1, 0, spread],
    [0, cells, spread, cells],
    [cells - 1, 1, spread + cells, spread],
  ] as const;
}

/** The light in its place, with the cells of its edges stretched outwards. */
function drawGlow(context: CanvasRenderingContext2D, light: HTMLCanvasElement) {
  for (const [sourceX, sourceWidth, x, width] of getSpans(LIGHT_SIZE[0], SPREAD[0])) {
    for (const [sourceY, sourceHeight, y, height] of getSpans(LIGHT_SIZE[1], SPREAD[1])) {
      context.drawImage(light, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
    }
  }
}

interface DetailsVideoAmbientProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  /** Where the video is: the light has to come out of its edges. */
  boxStyle: CSSProperties;
}

/** The light of the theme video on the page behind it: its own picture, reduced to soft colours. */
function DetailsVideoAmbient({ videoRef, boxStyle }: DetailsVideoAmbientProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const output = canvasRef.current?.getContext('2d');
    if (!output) return;
    output.imageSmoothingEnabled = true;

    const [sample, ...halves] = createScaled(
      LIGHT_SIZE,
      Array.from({ length: HALVINGS }, (_, index) => HALVINGS - index),
    );
    const light = createSurface(...LIGHT_SIZE);
    const glow = createSurface(...GLOW_SIZE);
    const doubles = createScaled(
      GLOW_SIZE,
      Array.from({ length: DOUBLINGS - 1 }, (_, index) => index + 1),
    );
    let hasFrame = false;

    const draw = () => {
      const video = videoRef.current;
      if (!video || !hasNewPicture(video, hasFrame)) return;

      drawShownPicture(sample, video);
      light.globalAlpha = hasFrame ? FRAME_WEIGHT : 1;
      light.drawImage(drawThrough(sample.canvas, halves), 0, 0, ...LIGHT_SIZE);
      hasFrame = true;

      drawGlow(glow, light.canvas);
      drawThrough(glow.canvas, [...doubles, output]);
    };

    draw();
    const interval = window.setInterval(draw, DRAW_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [videoRef]);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
      <div className="absolute top-0 right-0" style={boxStyle}>
        <canvas
          ref={canvasRef}
          width={GLOW_SIZE[0] * 2 ** DOUBLINGS}
          height={GLOW_SIZE[1] * 2 ** DOUBLINGS}
          className="absolute"
          style={GLOW_STYLE}
        />
      </div>
    </div>
  );
}

export default DetailsVideoAmbient;
