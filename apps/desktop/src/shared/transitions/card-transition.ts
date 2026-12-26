import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { watchFrames } from '@/shared/debug/perf';
import { preloadImages } from '@/shared/images/image-preload';
import { getBackdropSize, getHeroSize, getImageSrc } from '@/shared/images/image-source';
import { setInputLocked } from './input-lock';

/**
 * Transition between a card (of a library, of a collection, of the related content) and the
 * details of what it shows. The poster of the card is the element that travels:
 *
 *  - Opening: it goes from its card to where the details page has it (the cover of an album or a
 *    playlist) or, for the rest (movies, series, collections), it grows to cover the screen while
 *    the poster fades into the background of the page (its image, or the colors without one).
 *  - Going back: the same movement the other way, to the card the user came from, where it lands
 *    with a slight bounce. The background fades back into the poster near the end.
 *
 * What travels is a layer of its own (card-transition-layer), over everything, that only moves
 * (transform and opacity): the pages under it do not have to cooperate, only to show their cover
 * hidden meanwhile.
 */
export const CARD_TRANSITION = {
  ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
  /** The poster moving between a card and a cover. */
  moveMs: 360,
  /** The card of a movie, a series or a collection growing to cover the screen. */
  growMs: 650,
  /** When, while it grows, the page is opened: the card covers almost all of the screen. */
  openPageAtMs: 480,
  /** The layer going away once it covers the screen, over the page that it has opened. */
  revealMs: 260,
  /** The layer coming over the page, before it shrinks back to its card. */
  coverPageMs: 140,
  /** Going back to the card, bounce included. */
  returnMs: 640,
  /** The same for a cover, which has less way to go. */
  returnCoverMs: 500,
  /** How much smaller than its card it gets before it grows back to it. */
  bounce: 0.06,
  /** The content of the page coming in after the poster has left. */
  riseMs: 420,
  riseStepMs: 60,
  /** Never keep the input locked longer than this. */
  failsafeMs: 2500,
  /** How long to wait for the element the poster is going to (the page has to be there). */
  waitForTargetMs: 1400,
  /** The content of a page goes out before the poster goes back to its card. */
  leaveMs: 220,
  /**
   * Opening a cover: the page with the card fades out around the poster, which leaves at once (a
   * copy of the page, since the next one is already under it).
   */
  pageFadeOutMs: 300,
} as const;

export type CardKind = 'cover' | 'backdrop';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CardOrigin {
  /** `album:<id>`: the page that this card opens. */
  itemKey: string;
  /** `data-focus-key` of the card, to find it again when coming back. */
  focusKey: string;
  box: Box;
  imageSrc: string;
  /** Of the whole picture, which the card may be cropping (width / height). */
  imageAspect: number;
  kind: CardKind;
  /** Background of the page, as it is drawn there. Without it, the page has the colors. */
  backdropSrc?: string;
  /** Image the colors of the page come from. */
  colorsSrc?: string;
  /** Border radius of the poster, in px. */
  radius: number;
}

type Phase = 'idle' | 'opening' | 'returning';

interface CardTransitionState {
  phase: Phase;
  origin: CardOrigin | null;
  /** Where the poster starts when it goes back: the cover of the page it is leaving. */
  returnFrom: Box | null;
  /** The cover of the page is hidden: the poster is on its way to it (or has just left it). */
  coverHidden: boolean;
  /** The page has just been opened from a card: its content comes in with a movement. */
  entering: boolean;
  /** Time to wait before the content of the page comes in (the poster has to go first). */
  riseBaseMs: number;
  /** The page is being left towards its card: its content goes out with a movement. */
  leaving: boolean;
}

export const useCardTransition = create<CardTransitionState>()(() => ({
  phase: 'idle',
  origin: null,
  returnFrom: null,
  coverHidden: false,
  entering: false,
  riseBaseMs: 0,
  leaving: false,
}));

/** The page entering after a card, so its content comes in with a movement. */
export function useCardEntering(): boolean {
  return useSyncExternalStore(
    useCardTransition.subscribe,
    () => useCardTransition.getState().entering,
  );
}

/** Time to wait before the content of the page rises: the poster of a cover goes first. */
export function useRiseBase(): number {
  return useSyncExternalStore(
    useCardTransition.subscribe,
    () => useCardTransition.getState().riseBaseMs,
  );
}

/** The page is going back to its card: its content goes out. */
export function useCardLeaving(): boolean {
  return useSyncExternalStore(
    useCardTransition.subscribe,
    () => useCardTransition.getState().leaving,
  );
}

/** The cover of the page is on its way: it is not drawn yet. */
export function useCoverHidden(): boolean {
  return useSyncExternalStore(
    useCardTransition.subscribe,
    () => useCardTransition.getState().coverHidden,
  );
}

/** Where each page was opened from: going back from it brings the poster back to that card. */
const origins = new Map<string, CardOrigin>();

/**
 * The sections of a page rise after this: the poster of a cover goes first; the card that covers the
 * screen has to be going away.
 */
const COVER_RISE_MS = 220;
const SECTIONS_RISE_MS = CARD_TRANSITION.growMs - CARD_TRANSITION.openPageAtMs;

/** The details of a title and of a collection do not ask for their background in the same size. */
function backdropUrl(itemKey: string, backgroundSrc: string | undefined): string | undefined {
  const tmdbSize = itemKey.startsWith('collection:') ? getBackdropSize() : getHeroSize();
  return getImageSrc(backgroundSrc || undefined, { tmdbSize });
}

/** The picture of the card that opened this page, already on screen: it stands in for its cover. */
export function cardImageOf(pathname: string): string | undefined {
  const itemKey = itemKeyFromPath(pathname);
  return itemKey ? origins.get(itemKey)?.imageSrc : undefined;
}

/** The background that each page has on screen, which may not be the one its card knew about. */
const pageBackdrops = new Map<string, string | undefined>();

export function reportPageBackdrop(itemKey: string, backgroundSrc: string | undefined): void {
  pageBackdrops.set(itemKey, backgroundSrc);
}

let failsafeTimer: ReturnType<typeof setTimeout> | undefined;
let enteringTimer: ReturnType<typeof setTimeout> | undefined;

const PAGE_PATH = /^\/(?:downloads\/)?details\/(movie|series|album|playlist|collection)\/([^/]+)/;

/** `album:<id>` of the details page at this path, if it is one. */
export function itemKeyFromPath(pathname: string): string | undefined {
  const match = PAGE_PATH.exec(pathname);
  return match ? `${match[1]}:${match[2]}` : undefined;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function boxOf(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

export function findCard(focusKey: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(focusKey)}"]`);
}

/** Ends the transition: the layer goes, the cover shows and the input is given back. */
export function finishCardTransition(): void {
  clearTimeout(failsafeTimer);
  failsafeTimer = undefined;
  useCardTransition.setState({
    phase: 'idle',
    origin: null,
    returnFrom: null,
    coverHidden: false,
    leaving: false,
  });
  setInputLocked('card-transition', false);
}

function start(partial: Partial<CardTransitionState>): void {
  watchFrames(partial.phase === 'returning' ? 'card → back to its card' : 'card → page');
  clearTimeout(failsafeTimer);
  useCardTransition.setState({ ...partial });
  setInputLocked('card-transition', true);
  failsafeTimer = setTimeout(finishCardTransition, CARD_TRANSITION.failsafeMs);
}

/** The next page has to bring its content in: for a moment, until it has. */
function markEntering(riseBaseMs: number): void {
  clearTimeout(enteringTimer);
  useCardTransition.setState({ entering: true, riseBaseMs });
  enteringTimer = setTimeout(() => useCardTransition.setState({ entering: false }), 1500);
}

interface OpenFromCardOptions {
  /** `data-focus-key` of the card that was pressed. */
  focusKey: string;
  type: string;
  id: string;
  /** The cover of the page is the poster itself (albums and playlists). */
  kind: CardKind;
  /** Background of the page that opens: loaded before, so it does not fade in over the gradient. */
  backgroundSrc?: string;
  /** Image the colors of that page come from. */
  colorsSrc?: string;
}

/**
 * The card was pressed: the poster is lifted from it and the page is opened (`go`). Without a card
 * on screen, or with reduced motion, it is just `go`.
 */
export function openFromCard(
  { focusKey, type, id, kind, backgroundSrc, colorsSrc }: OpenFromCardOptions,
  go: () => void,
): void {
  const card = findCard(focusKey);
  const image = card?.querySelector<HTMLImageElement>('img');
  const source = image?.currentSrc || image?.src;
  if (!card || !image || !source || prefersReducedMotion()) {
    go();
    return;
  }

  const itemKey = `${type}:${id}`;
  const backdropSrc = backdropUrl(itemKey, backgroundSrc);
  // The background of the page, already loaded when it comes in
  preloadImages([backdropSrc]);
  pageBackdrops.delete(itemKey);

  const origin: CardOrigin = {
    itemKey,
    backdropSrc,
    colorsSrc,
    focusKey,
    box: boxOf(image),
    imageSrc: source,
    imageAspect:
      image.naturalWidth && image.naturalHeight
        ? image.naturalWidth / image.naturalHeight
        : image.clientWidth / image.clientHeight,
    kind,
    radius:
      Number.parseFloat(getComputedStyle(image.parentElement ?? image).borderTopLeftRadius) || 0,
  };
  origins.set(origin.itemKey, origin);
  lastCardWidth = origin.box.width;

  start({
    phase: 'opening',
    origin,
    returnFrom: null,
    coverHidden: kind === 'cover',
  });

  // A cover (album, playlist) travels from its card to the page, which is there from the start. For
  // the rest (movies, series, collections) the card grows over the list, and the page is opened
  // when the list is almost out of sight
  const openPage = () => {
    markEntering(kind === 'cover' ? COVER_RISE_MS : SECTIONS_RISE_MS);
    go();
  };
  if (kind === 'cover') {
    // The list does not go in one frame: a copy of it fades out over the page that comes
    fadeOutPageSnapshot(focusKey);
    openPage();
  } else setTimeout(openPage, CARD_TRANSITION.openPageAtMs);
}

/** The elements of the copy whose original is scrolled, and how much. Before anything is removed. */
function scrolledCopies(source: HTMLElement, copy: HTMLElement) {
  const copied = copy.querySelectorAll<HTMLElement>('*');
  const scrolled: { element: HTMLElement; top: number; left: number }[] = [];
  source.querySelectorAll<HTMLElement>('*').forEach((original, index) => {
    const element = copied[index];
    const { scrollTop: top, scrollLeft: left } = original;
    if (element && (top || left)) scrolled.push({ element, top, left });
  });
  return scrolled;
}

/**
 * A library has all its cards in the page, and only a few rows are on screen: the others keep their
 * place in the copy, but not their content (hundreds of images to lay out as the poster leaves).
 */
function emptyCardsOutOfSight(source: HTMLElement, copy: HTMLElement): void {
  const copied = copy.querySelectorAll<HTMLElement>('[data-focus-key]');
  const emptied: { card: HTMLElement; height: number }[] = [];
  source.querySelectorAll<HTMLElement>('[data-focus-key]').forEach((original, index) => {
    const card = copied[index];
    const { left, top, right, bottom } = original.getBoundingClientRect();
    const isInSight =
      bottom > 0 && right > 0 && top < window.innerHeight && left < window.innerWidth;
    if (card && !isInSight) emptied.push({ card, height: original.offsetHeight });
  });
  for (const { card, height } of emptied) {
    card.replaceChildren();
    card.style.height = `${height}px`;
  }
}

/**
 * A still copy of the page on screen (and of its bar), over the next one, that fades out: the page
 * is changed at once, so the poster can leave at once, but the list does not vanish in one frame.
 * Only a picture: nothing in it can be focused, found or clicked.
 */
function fadeOutPageSnapshot(cardFocusKey: string): void {
  const sources = document.querySelectorAll<HTMLElement>('[data-page-snapshot]');
  for (const source of sources) {
    const box = source.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;

    const copy = source.cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-page-snapshot');
    // The picture of the card that opens is the poster now, which leaves it: it is not left behind
    const card = copy.querySelector(`[data-focus-key="${CSS.escape(cardFocusKey)}"]`);
    const poster = card?.querySelector<HTMLElement>('img');
    if (poster) poster.style.visibility = 'hidden';

    // What is read of the page is read before the copy is in the document: one layout, not many
    const scrolled = scrolledCopies(source, copy);
    emptyCardsOutOfSight(source, copy);
    // The entrance animations would start again in the copy, with everything in it invisible
    for (const element of copy.querySelectorAll('.rise, .leave')) {
      element.classList.remove('rise', 'leave');
    }
    // Whatever looks for the page (a card, the cover, a focus key) must find the real one
    for (const element of copy.querySelectorAll('[data-focus-key], [data-shared-cover], [id]')) {
      element.removeAttribute('data-focus-key');
      element.removeAttribute('data-shared-cover');
      element.removeAttribute('id');
    }

    Object.assign(copy.style, {
      position: 'fixed',
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
      margin: '0',
      zIndex: '9997',
      pointerEvents: 'none',
      willChange: 'opacity',
    });
    copy.setAttribute('aria-hidden', 'true');
    copy.inert = true;
    // A copied video would start again, and its first frame would show instead of where it was
    for (const media of copy.querySelectorAll('video, audio, iframe')) media.remove();
    // Inside the root, which is a stacking context of its own (global.css): out of it the copy would
    // be over everything in the app, and the poster would be seen through it as it fades
    (document.getElementById('root') ?? document.body).appendChild(copy);

    // The copies start at the top of their scroll: as the page had them
    for (const { element, top, left } of scrolled) {
      element.scrollTop = top;
      element.scrollLeft = left;
    }

    const animation = copy.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: CARD_TRANSITION.pageFadeOutMs,
      easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
      fill: 'forwards',
    });
    void animation.finished.catch(() => undefined).finally(() => copy.remove());
  }
}

/** Width of the last card that opened a page: what a cover is compared with to scale its corners. */
let lastCardWidth = 0;

/** How many times wider than the cards a cover of `coverWidth` px is. 1 while no card is known. */
export function coverScaleOverCard(coverWidth: number): number {
  return lastCardWidth > 0 ? Math.max(1, coverWidth / lastCardWidth) : 1;
}

/** The page was opened from somewhere else (the home): going back from it is not a card's business. */
export function forgetOrigin(type: string, id: string): void {
  origins.delete(`${type}:${id}`);
}

/**
 * Going back from a page that was opened from a card: the poster leaves the page and travels to the
 * card (`navigateBack` takes the user there). False when it was not opened from one.
 */
export function tryCardReturn(navigateBack: () => void): boolean {
  const state = useCardTransition.getState();
  if (state.phase !== 'idle' || prefersReducedMotion()) return false;

  const itemKey = itemKeyFromPath(window.location.pathname);
  const origin = itemKey ? origins.get(itemKey) : undefined;
  if (!itemKey || !origin) return false;

  const cover = origin.kind === 'cover' ? document.querySelector('[data-shared-cover]') : null;
  origins.delete(itemKey);

  // Going back soon after opening it: the page that comes back is not entering from a card, and
  // must not bring its content in as if it were
  clearTimeout(enteringTimer);

  const backdropSrc = pageBackdrops.has(itemKey)
    ? backdropUrl(itemKey, pageBackdrops.get(itemKey))
    : origin.backdropSrc;

  start({
    phase: 'returning',
    origin: { ...origin, backdropSrc },
    // A cover leaves from where it is; a poster that was the background comes from the whole screen
    returnFrom: cover ? boxOf(cover) : null,
    coverHidden: !!cover,
    entering: false,
  });

  if (cover) {
    // The content on the right of the cover goes out, and then the page is left (the poster waits
    // on its cover, and goes to the card when it is there)
    useCardTransition.setState({ leaving: true });
    setTimeout(navigateBack, CARD_TRANSITION.leaveMs);
  } else if (origin.kind === 'backdrop') {
    // The layer covers the page first, so the list does not show through it
    setTimeout(navigateBack, CARD_TRANSITION.coverPageMs);
  } else {
    navigateBack();
  }
  return true;
}

/** The page that the card opened has its cover on screen: the poster has landed on it. */
export function landCoverOnPage(): void {
  useCardTransition.setState({ coverHidden: false });
}
