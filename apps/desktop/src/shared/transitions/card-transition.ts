import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { watchFrames } from '@/shared/debug/perf';
import { preloadImages } from '@/shared/images/image-preload';
import { getBackdropSize, getImageSrc } from '@/shared/images/image-source';
import { setInputLocked } from './input-lock';

/**
 * Transition between a card (of a library, of a collection, of the related content) and the
 * details of what it shows. The poster of the card is the element that travels:
 *
 *  - Opening: it goes from its card to where the details page has it (the cover of an album or a
 *    playlist) or, for the rest (movies, series, collections), it grows and dissolves into the
 *    background of the page.
 *  - Going back: the same movement the other way, to the card the user came from.
 *
 * What travels is a layer of its own (card-transition-layer), over everything, that only moves
 * (transform and opacity): the pages under it do not have to cooperate, only to show their cover
 * hidden meanwhile.
 */
export const CARD_TRANSITION = {
  ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
  /** The poster moving between a card and a cover. */
  moveMs: 360,
  /** The poster of a movie or a series growing and dissolving into the page: slower. */
  growMs: 1000,
  /** How much of the way to covering the screen it grows before it is gone (0 to 1). */
  growReach: 0.55,
  /** The content of the page coming in after the poster has left. */
  riseMs: 420,
  riseStepMs: 60,
  /** Never keep the input locked longer than this. */
  failsafeMs: 2500,
  /** How long to wait for the element the poster is going to (the page has to be there). */
  waitForTargetMs: 1400,
  /** The content of a page goes out before the poster goes back to its card. */
  leaveMs: 220,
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
  kind: CardKind;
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

/** The sections of a page rise after this: the poster of a cover goes first; otherwise, at once. */
const COVER_RISE_MS = 220;
const SECTIONS_RISE_MS = 100;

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
  enteringTimer = setTimeout(() => useCardTransition.setState({ entering: false }), 1200);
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
}

/**
 * The card was pressed: the poster is lifted from it and the page is opened (`go`). Without a card
 * on screen, or with reduced motion, it is just `go`.
 */
export function openFromCard(
  { focusKey, type, id, kind, backgroundSrc }: OpenFromCardOptions,
  go: () => void,
): void {
  const card = findCard(focusKey);
  const image = card?.querySelector<HTMLImageElement>('img');
  const source = image?.currentSrc || image?.src;
  if (!card || !image || !source || prefersReducedMotion()) {
    go();
    return;
  }

  // The background of the page, already loaded when it comes in
  preloadImages([getImageSrc(backgroundSrc, { tmdbSize: getBackdropSize() })]);

  const origin: CardOrigin = {
    itemKey: `${type}:${id}`,
    focusKey,
    box: boxOf(image),
    imageSrc: source,
    kind,
    radius:
      Number.parseFloat(getComputedStyle(image.parentElement ?? image).borderTopLeftRadius) || 0,
  };
  origins.set(origin.itemKey, origin);

  // A cover (album, playlist) travels from its card to the page. For the rest (movies, series,
  // collections) there is no poster to carry: the page comes in and its sections rise one after
  // the other. The origin is kept either way, to bring the poster back to its card when going back.
  if (kind === 'cover') {
    start({ phase: 'opening', origin, returnFrom: null, coverHidden: true });
    markEntering(COVER_RISE_MS);
  } else {
    markEntering(SECTIONS_RISE_MS);
  }
  go();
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

  start({
    phase: 'returning',
    origin,
    // A cover leaves from where it is; a poster that was the background comes from the whole screen
    returnFrom: cover ? boxOf(cover) : null,
    coverHidden: !!cover,
  });

  if (cover) {
    // The content on the right of the cover goes out, and then the page is left (the poster waits
    // on its cover, and goes to the card when it is there)
    useCardTransition.setState({ leaving: true });
    setTimeout(navigateBack, CARD_TRANSITION.leaveMs);
  } else {
    navigateBack();
  }
  return true;
}

/** The page that the card opened has its cover on screen: the poster has landed on it. */
export function landCoverOnPage(): void {
  useCardTransition.setState({ coverHidden: false });
}
