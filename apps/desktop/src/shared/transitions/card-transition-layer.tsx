import { useEffect, useRef } from 'react';
import GradientBackground from '@/shared/components/backgrounds/gradient-background';
import { isImageLoaded, markImageLoaded } from '@/shared/images/image-preload';
import { type BoxPath, bounceTo, easeOutQuart, grow, lerp, smoothstep } from './card-motion';
import {
  type Box,
  CARD_TRANSITION,
  findCard,
  finishCardTransition,
  landCoverOnPage,
  useCardTransition,
} from './card-transition';

const HIDE_STYLE_ID = 'card-transition-hide';

/** Hides a card while its poster is somewhere else. */
function hideCard(focusKey: string): void {
  let style = document.getElementById(HIDE_STYLE_ID);
  if (!style) {
    style = document.createElement('style');
    style.id = HIDE_STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = `[data-focus-key="${CSS.escape(focusKey)}"]{opacity:0 !important}`;
}

function showCards(): void {
  document.getElementById(HIDE_STYLE_ID)?.remove();
}

const nextFrame = () =>
  new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));

function boxOf(element: Element | null): Box | null {
  if (!element) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0 ? { left, top, width, height } : null;
}

const isSameBox = (a: Box, b: Box) =>
  Math.abs(a.left - b.left) < 0.5 &&
  Math.abs(a.top - b.top) < 0.5 &&
  Math.abs(a.width - b.width) < 0.5 &&
  Math.abs(a.height - b.height) < 0.5;

/** The image of a card as it is on screen (its card scales when it is focused). */
function cardImageBox(focusKey: string): Box | null {
  const card = findCard(focusKey);
  return card ? boxOf(card.querySelector('img') ?? card) : null;
}

/** A card with the focus has grown to its final size. */
function isCardFocused(focusKey: string): boolean {
  return !!findCard(focusKey)?.querySelector('[data-card-focused]');
}

/**
 * Waits for `get` to return a box that stays the same for a few frames (the page or the grid that
 * it is in has finished moving), and that `isReady` allows. After `ms` it takes what it has: the
 * box is measured once, and the poster goes to it with no more measures.
 */
async function waitForSettledBox(
  get: () => Box | null,
  isReady: () => boolean,
  ms: number,
  isCancelled: () => boolean,
): Promise<Box | null> {
  const startedAt = performance.now();
  let last: Box | null = null;
  let steadyFrames = 0;

  while (!isCancelled()) {
    const box = get();
    if (box && last && isSameBox(box, last)) steadyFrames += 1;
    else steadyFrames = 0;
    last = box;

    const timedOut = performance.now() - startedAt > ms;
    if (box && ((steadyFrames >= 3 && isReady()) || timedOut)) return box;
    if (timedOut) return null;
    await nextFrame();
  }
  return null;
}

function setBox(element: HTMLElement, box: Box): void {
  Object.assign(element.style, {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    visibility: 'visible',
  });
}

const FLIGHT_FRAMES = 28;
/** The way between a card and the whole screen changes the size a lot: a keyframe per frame. */
const SCREEN_FRAMES = 60;
/** How dark the background of a page is over its image, and over its colors. */
const IMAGE_VEIL = 0.9;
const COLORS_VEIL = 0.2;
/** The image is lighter at the size of the card, to be seen while it travels. */
const CARD_VEIL = 0.35;

type Size = Pick<Box, 'width' | 'height'>;

/** Puts the picture, with a size of its own, in the middle of the layer that has `layer` as size. */
function centerImage(image: HTMLElement, layer: Size, size: Size): void {
  Object.assign(image.style, {
    position: 'absolute',
    left: `${(layer.width - size.width) / 2}px`,
    top: `${(layer.height - size.height) / 2}px`,
    width: `${size.width}px`,
    height: `${size.height}px`,
    maxWidth: 'none',
  });
}

/** The whole picture, big enough to cover both ends of a flight. */
function pictureSize(from: Box, to: Box, aspect: number): Size {
  const height = Math.max(from.height, to.height, from.width / aspect, to.width / aspect);
  return { width: height * aspect, height };
}

/**
 * The poster goes along `path` with transforms only, so it moves on the compositor and does not
 * depend on what the main thread is doing (the page it goes to is being mounted and filled).
 *
 * A change of size would deform the picture with a plain scale (a card and a cover are not the same
 * shape): the layer is scaled in x and y by their own, and the image inside is scaled the other way
 * (`1/sx`, `1/sy`) and by what a `cover` fit needs (`fit`). The image has the shape of the whole
 * picture, not of the box it starts in: each box crops what a card or a cover of its size would,
 * and what the card did not show comes in on the way. The path is sampled in frames.
 */
function flightKeyframes(
  path: BoxPath,
  picture: Size,
  frames: number,
): { layer: Keyframe[]; image: Keyframe[] } {
  const from = path(0);
  const layer: Keyframe[] = [];
  const image: Keyframe[] = [];

  for (let frame = 0; frame <= frames; frame += 1) {
    const { left, top, width, height } = path(frame / frames);
    const scaleX = width / from.width;
    const scaleY = height / from.height;
    const fit = Math.max(width / picture.width, height / picture.height);

    layer.push({
      transform: `translate(${left - from.left}px, ${top - from.top}px) scale(${scaleX}, ${scaleY})`,
    });
    image.push({ transform: `scale(${fit / scaleX}, ${fit / scaleY})` });
  }
  return { layer, image };
}

interface CardScreenFlight {
  path: BoxPath;
  card: Box;
  radius: number;
  hasImage: boolean;
  isOpening: boolean;
}

/**
 * Between a card and the whole screen. The layer is as big as the screen and scaled down to the
 * box of each moment; the poster (as big as the card) and the background (as big as the screen)
 * are scaled back inside it, so each one covers the box without being deformed. The poster is over
 * the background: it fades out as the card starts to grow, and back in when it is almost in place.
 */
function cardScreenKeyframes({ path, card, radius, hasImage, isOpening }: CardScreenFlight) {
  const screen = { width: window.innerWidth, height: window.innerHeight };
  const layer: Keyframe[] = [];
  const corners: Keyframe[] = [];
  const backdrop: Keyframe[] = [];
  const poster: Keyframe[] = [];
  const veil: Keyframe[] = [];

  for (let frame = 0; frame <= SCREEN_FRAMES; frame += 1) {
    const time = frame / SCREEN_FRAMES;
    const { left, top, width, height } = path(time);
    const scaleX = width / screen.width;
    const scaleY = height / screen.height;
    const screenFit = Math.max(scaleX, scaleY);
    const cardFit = Math.max(width / card.width, height / card.height);
    // 0 at the size of the card (or under it, in the bounce), 1 covering the screen
    const grown = Math.min(1, Math.max(0, (width - card.width) / (screen.width - card.width || 1)));
    // Opening, at the start; going back, by how close it is to its card and not by time
    const posterOpacity = isOpening
      ? 1 - smoothstep(0.0, 0.25, time)
      : 1 - smoothstep(0.0, 0.15, grown);
    const radiusNow = radius * (1 - grown);

    layer.push({ transform: `translate(${left}px, ${top}px) scale(${scaleX}, ${scaleY})` });
    corners.push({ borderRadius: `${radiusNow / scaleX}px / ${radiusNow / scaleY}px` });
    backdrop.push({ transform: `scale(${screenFit / scaleX}, ${screenFit / scaleY})` });
    poster.push({
      transform: `scale(${cardFit / scaleX}, ${cardFit / scaleY})`,
      opacity: posterOpacity,
    });
    veil.push({ opacity: hasImage ? lerp(CARD_VEIL, IMAGE_VEIL, grown) : COLORS_VEIL });
  }
  return { layer, corners, backdrop, poster, veil };
}

/**
 * The layer over everything that carries the poster of a card between a list and its details (see
 * card-transition.ts). It only moves: transform and opacity.
 */
function CardTransitionLayer() {
  const phase = useCardTransition((state) => state.phase);
  const origin = useCardTransition((state) => state.origin);
  const returnFrom = useCardTransition((state) => state.returnFrom);
  const layerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const image = imageRef.current;
    if (phase === 'idle' || !origin || !layer || !image) return;

    let cancelled = false;
    const isCancelled = () => cancelled;
    const animations: Animation[] = [];
    const run = (
      element: HTMLElement,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ) => {
      const animation = element.animate(keyframes, options);
      animations.push(animation);
      return animation.finished.catch(() => undefined);
    };
    const stopAnimations = () => {
      for (const animation of animations) animation.cancel();
      animations.length = 0;
    };
    const fade = (from: number, to: number, ms: number) =>
      run(layer, [{ opacity: from }, { opacity: to }], {
        duration: ms,
        easing: 'ease-out',
        fill: 'forwards',
      });

    const fly = (path: BoxPath, ms: number, frames: number = FLIGHT_FRAMES) => {
      // A new flight starts from where the last one left the poster
      stopAnimations();
      const from = path(0);
      const picture = pictureSize(from, path(1), origin.imageAspect);
      setBox(layer, from);
      // The layer is scaled along the flight and its corners with it: they start in the proportion
      // of the size it starts at (a cover is bigger than a card) and end as the card has them
      layer.style.borderRadius = `${origin.radius * (from.width / origin.box.width)}px`;
      centerImage(image, from, picture);
      const keyframes = flightKeyframes(path, picture, frames);
      const options = { duration: ms, easing: 'linear', fill: 'forwards' } as const;
      return Promise.all([
        run(layer, keyframes.layer, options),
        run(image, keyframes.image, options),
      ]);
    };
    const glide = (from: Box, to: Box, ms: number = CARD_TRANSITION.moveMs) =>
      fly(grow(from, to, easeOutQuart), ms);

    const screenBox = (): Box => ({
      left: 0,
      top: 0,
      width: window.innerWidth,
      height: window.innerHeight,
    });

    /** Movies, series and collections: between their card and the whole screen. */
    const flyScreen = (path: BoxPath, ms: number) => {
      const backdrop = backdropRef.current;
      const veil = veilRef.current;
      if (!backdrop || !veil) return Promise.resolve();

      const keyframes = cardScreenKeyframes({
        path,
        card: origin.box,
        radius: origin.radius,
        hasImage: !!origin.backdropSrc,
        isOpening: phase === 'opening',
      });
      const options = { duration: ms, easing: 'linear', fill: 'both' } as const;
      return Promise.all([
        run(layer, keyframes.layer, options),
        // On its own: it is not done by the compositor, and the movement must be
        run(layer, keyframes.corners, options),
        run(backdrop, keyframes.backdrop, options),
        run(image, keyframes.poster, options),
        run(veil, keyframes.veil, options),
      ]);
    };

    /** The layer is as big as the screen, with the poster (as big as the card) in its middle. */
    const placeOnScreen = () => {
      setBox(layer, screenBox());
      layer.style.borderRadius = '0px';
      centerImage(image, screenBox(), origin.box);
    };

    const openCover = async () => {
      // Lifted over its card at once: the list fades out around it while the page comes
      setBox(layer, origin.box);
      layer.style.borderRadius = `${origin.radius}px`;
      centerImage(image, origin.box, pictureSize(origin.box, origin.box, origin.imageAspect));
      // The page has to be there, and still: its cover is where the poster goes
      const target = await waitForSettledBox(
        () => boxOf(document.querySelector('[data-shared-cover]')),
        () => true,
        CARD_TRANSITION.waitForTargetMs,
        isCancelled,
      );
      if (cancelled) return;

      if (target) {
        await glide(origin.box, target);
        if (cancelled) return;
        // The cover of the page is drawn under the poster, and the poster goes the next frame
        landCoverOnPage();
        await nextFrame();
      } else {
        setBox(layer, origin.box);
        landCoverOnPage();
        await fade(1, 0, CARD_TRANSITION.revealMs);
      }
    };

    const openOnScreen = async () => {
      placeOnScreen();
      await flyScreen(grow(origin.box, screenBox()), CARD_TRANSITION.growMs);
      // The page is under it: a couple of frames to have it painted
      await nextFrame();
      await nextFrame();
      if (cancelled) return;
      await fade(1, 0, CARD_TRANSITION.revealMs);
    };

    /** The layer comes over the page it is leaving, as that page looks, and then it shrinks. */
    const shrinkFromScreen = async () => {
      placeOnScreen();
      image.style.opacity = '0';
      if (veilRef.current) {
        veilRef.current.style.opacity = `${origin.backdropSrc ? IMAGE_VEIL : COLORS_VEIL}`;
      }
      await fade(0, 1, CARD_TRANSITION.coverPageMs);
      if (cancelled) return;
      await flyScreen(
        bounceTo(screenBox(), origin.box, CARD_TRANSITION.bounce),
        CARD_TRANSITION.returnMs,
      );
    };

    /** The poster alone again, in the box of the card, to correct where it has landed. */
    const keepOnlyPoster = () => {
      stopAnimations();
      image.style.opacity = '1';
      if (backdropRef.current) backdropRef.current.style.display = 'none';
      layer.style.borderRadius = `${origin.radius}px`;
    };

    /**
     * Going back. The card was at `origin.box` when it was pressed (focused: at its final size), and
     * the grid comes back to it: the poster goes there at once, while the grid comes in, and only
     * when it lands it looks where the card really is and corrects the little that it differs
     */
    const goBack = async () => {
      hideCard(origin.focusKey);
      if (origin.kind === 'cover') {
        // A cover leaves from where it is (or, without it on screen, from the whole screen)
        await fly(
          bounceTo(returnFrom ?? screenBox(), origin.box, CARD_TRANSITION.bounce),
          CARD_TRANSITION.returnCoverMs,
          SCREEN_FRAMES,
        );
      } else {
        await shrinkFromScreen();
      }
      if (cancelled) return;

      const landed = await waitForSettledBox(
        () => cardImageBox(origin.focusKey),
        () => isCardFocused(origin.focusKey),
        CARD_TRANSITION.waitForTargetMs,
        isCancelled,
      );
      if (cancelled) return;
      if (!landed) {
        // The card is not there (the user went somewhere else): the poster just goes
        await fade(1, 0, 200);
      } else if (!isSameBox(landed, origin.box)) {
        if (origin.kind === 'backdrop') keepOnlyPoster();
        await glide(origin.box, landed, 180);
      }
    };

    const play = async () => {
      if (phase === 'returning') {
        await goBack();
        if (cancelled) return;
        // The card is drawn under the poster, and the poster goes the next frame
        showCards();
        await nextFrame();
      } else if (origin.kind === 'cover') await openCover();
      else await openOnScreen();

      if (!cancelled) finishCardTransition();
    };

    void play();

    return () => {
      cancelled = true;
      for (const animation of animations) animation.cancel();
      showCards();
    };
  }, [phase, origin, returnFrom]);

  if (phase === 'idle' || !origin) return null;

  return (
    <div
      key={`${phase}:${origin.itemKey}`}
      ref={layerRef}
      aria-hidden
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        width: 0,
        height: 0,
        zIndex: 9998,
        pointerEvents: 'none',
        transformOrigin: '0 0',
        overflow: 'hidden',
        visibility: 'hidden',
        borderRadius: origin.radius,
        willChange: 'transform, opacity',
        contain: 'layout paint',
      }}
    >
      {origin.kind === 'backdrop' && (
        // What the page has behind: its colors and, over them, its image
        <div
          ref={backdropRef}
          style={{ position: 'absolute', inset: 0, background: '#000', willChange: 'transform' }}
        >
          <GradientBackground imageSrc={origin.colorsSrc} index={0} />
          {origin.backdropSrc && (
            <img
              src={origin.backdropSrc}
              alt=""
              draggable={false}
              onLoad={(event) => {
                markImageLoaded(event.currentTarget.src);
                event.currentTarget.style.opacity = '1';
              }}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                // Not downloaded yet: it comes in over the colors instead of all at once
                opacity: isImageLoaded(origin.backdropSrc) ? 1 : 0,
                transition: 'opacity 250ms ease-out',
              }}
            />
          )}
          <div
            ref={veilRef}
            style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0 }}
          />
        </div>
      )}
      <img
        ref={imageRef}
        src={origin.imageSrc}
        alt=""
        draggable={false}
        style={{
          position: 'relative',
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transformOrigin: '50% 50%',
          willChange: 'transform',
        }}
      />
    </div>
  );
}

export default CardTransitionLayer;
