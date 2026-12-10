import { useEffect, useRef } from 'react';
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

/** A card with the focus is the one that is bordered: it has grown to its final size. */
function isCardFocused(focusKey: string): boolean {
  return !!findCard(focusKey)?.querySelector('.border-white');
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

const lerp = (from: number, to: number, progress: number) => from + (to - from) * progress;

/** Starts fast and settles: the poster does not stop short. */
const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;

const FLIGHT_FRAMES = 28;

/**
 * The poster goes from `from` to `to` with transforms only, so it moves on the compositor and does
 * not depend on what the main thread is doing (the page it goes to is being mounted and filled).
 *
 * A change of size would deform the picture with a plain scale (a card and a cover are not the same
 * shape): the layer is scaled in x and y by their own, and the image inside is scaled the other way
 * (`1/sx`, `1/sy`) and by what a `cover` fit needs (`fit`), so it is always the picture that the
 * box has at that moment. The path is sampled in frames, to follow `easeOutQuart` and the fit.
 */
function flightKeyframes(
  from: Box,
  to: Box,
  imageAspect: number,
): { layer: Keyframe[]; image: Keyframe[] } {
  const coverScale = (width: number, height: number) =>
    Math.max(width, height * imageAspect) / Math.max(1, from.height * imageAspect);
  const baseScale = coverScale(from.width, from.height);
  const layer: Keyframe[] = [];
  const image: Keyframe[] = [];

  for (let frame = 0; frame <= FLIGHT_FRAMES; frame += 1) {
    const progress = easeOutQuart(frame / FLIGHT_FRAMES);
    const width = lerp(from.width, to.width, progress);
    const height = lerp(from.height, to.height, progress);
    const x = lerp(from.left, to.left, progress) - from.left;
    const y = lerp(from.top, to.top, progress) - from.top;
    const scaleX = width / from.width;
    const scaleY = height / from.height;
    // How much bigger than at the start the picture is, with the fit of `object-fit: cover`
    const fit = coverScale(width, height) / baseScale;

    layer.push({ transform: `translate(${x}px, ${y}px) scale(${scaleX}, ${scaleY})` });
    image.push({ transform: `scale(${fit / scaleX}, ${fit / scaleY})` });
  }
  return { layer, image };
}

const FADE = { duration: CARD_TRANSITION.moveMs, easing: 'ease-out', fill: 'forwards' } as const;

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
  const veilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const image = imageRef.current;
    const veil = veilRef.current;
    if (phase === 'idle' || !origin || !layer || !image || !veil) return;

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

    /** Aspect of the picture, to know how it is fitted in a box (`object-fit: cover`). */
    const imageAspect = () =>
      image.naturalWidth > 0 && image.naturalHeight > 0
        ? image.naturalWidth / image.naturalHeight
        : origin.box.width / origin.box.height;

    const fly = (from: Box, to: Box, ms: number = CARD_TRANSITION.moveMs) => {
      // A new flight starts from where the last one left the poster
      for (const animation of animations) animation.cancel();
      animations.length = 0;
      setBox(layer, from);
      const { layer: layerFrames, image: imageFrames } = flightKeyframes(from, to, imageAspect());
      const options = { duration: ms, easing: 'linear', fill: 'forwards' } as const;
      return Promise.all([run(layer, layerFrames, options), run(image, imageFrames, options)]);
    };

    /**
     * Movies, series and collections: the poster grows slowly and darkens, and dissolves before it
     * has covered the screen, into the page that is under it.
     */
    const dissolveIntoBackground = async () => {
      setBox(layer, origin.box);
      const reach = CARD_TRANSITION.growReach;
      const cover = Math.max(
        window.innerWidth / origin.box.width,
        window.innerHeight / origin.box.height,
      );
      const scale = 1 + (cover - 1) * reach;
      const centerX = lerp(origin.box.left + origin.box.width / 2, window.innerWidth / 2, reach);
      const centerY = lerp(origin.box.top + origin.box.height / 2, window.innerHeight / 2, reach);
      const end = `translate(${centerX - origin.box.left - (origin.box.width * scale) / 2}px, ${
        centerY - origin.box.top - (origin.box.height * scale) / 2
      }px) scale(${scale})`;
      await Promise.all([
        run(
          layer,
          [
            { transform: 'none', opacity: 1 },
            { transform: end, opacity: 1, offset: 0.3 },
            { transform: end, opacity: 0 },
          ],
          {
            duration: CARD_TRANSITION.growMs,
            easing: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
            fill: 'forwards',
          },
        ),
        run(veil, [{ opacity: 0 }, { opacity: 0.6 }], {
          duration: CARD_TRANSITION.growMs,
          easing: 'ease-out',
          fill: 'forwards',
        }),
      ]);
    };

    const play = async () => {
      if (phase === 'opening') {
        const coverBox = () => boxOf(document.querySelector('[data-shared-cover]'));
        // The page has to be there, and still: its cover is where the poster goes
        const target =
          origin.kind === 'cover'
            ? await waitForSettledBox(
                coverBox,
                () => true,
                CARD_TRANSITION.waitForTargetMs,
                isCancelled,
              )
            : null;
        if (cancelled) return;

        if (target) {
          await fly(origin.box, target);
          if (cancelled) return;
          // The cover of the page is drawn under the poster, and the poster goes the next frame
          landCoverOnPage();
          await nextFrame();
        } else {
          landCoverOnPage();
          await dissolveIntoBackground();
        }
      } else {
        // Going back. The card was at `origin.box` when it was pressed (focused: at its final
        // size), and the grid comes back to it: the poster goes there at once, while the content of
        // the page goes out and the grid comes in, and only when it lands it looks where the card
        // really is and corrects the little that it differs
        hideCard(origin.focusKey);
        const cover = Math.max(
          window.innerWidth / origin.box.width,
          window.innerHeight / origin.box.height,
        );
        const whole: Box = {
          left: (window.innerWidth - origin.box.width * cover) / 2,
          top: (window.innerHeight - origin.box.height * cover) / 2,
          width: origin.box.width * cover,
          height: origin.box.height * cover,
        };
        // A cover leaves from where it is; a poster that was the background, from the whole screen
        const start = returnFrom ?? whole;
        setBox(layer, start);
        const fades = returnFrom
          ? []
          : [
              run(layer, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1 }], FADE),
              run(veil, [{ opacity: 0.7 }, { opacity: 0 }], FADE),
            ];
        await Promise.all([fly(start, origin.box), ...fades]);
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
          await run(layer, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
        } else if (!isSameBox(landed, origin.box)) {
          await fly(origin.box, landed, 180);
        }
      }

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
      <img
        ref={imageRef}
        src={origin.imageSrc}
        alt=""
        draggable={false}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transformOrigin: '50% 50%',
          willChange: 'transform',
        }}
      />
      <div
        ref={veilRef}
        style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0 }}
      />
    </div>
  );
}

export default CardTransitionLayer;
