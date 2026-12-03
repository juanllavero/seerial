const MAX_CONCURRENT = 4;
const MAX_PENDING = 120;
/** Recently preloaded images kept referenced, so they stay in the memory of the webview. */
const MAX_RETAINED = 60;

const loaded = new Set<string>();
const pending = new Set<string>();
const retained: HTMLImageElement[] = [];
/** Images that can wait: downloaded only when nothing else is pending. */
let background: string[] = [];
let backgroundTimer: number | undefined;
/**
 * Pause between background downloads of server images: the server accepts 1000 requests per minute
 * from the whole app.
 */
const SERVER_PAUSE_MS = 150;
let active = 0;

/** An image that has already been loaded is shown without placeholder nor fade. */
export const isImageLoaded = (src: string | undefined): boolean => !!src && loaded.has(src);

export function markImageLoaded(src: string): void {
  loaded.add(src);
}

function next(): void {
  while (active < MAX_CONCURRENT) {
    const src = pending.values().next().value;
    if (src !== undefined) {
      pending.delete(src);
      download(src);
    } else if (!startBackgroundDownload()) {
      return;
    }
  }
}

function startBackgroundDownload(): boolean {
  if (backgroundTimer !== undefined) return false;

  let src = background.shift();
  while (src !== undefined && loaded.has(src)) src = background.shift();
  if (src === undefined) return false;

  if (src.includes('seerial-img')) {
    backgroundTimer = window.setTimeout(() => {
      backgroundTimer = undefined;
      next();
    }, SERVER_PAUSE_MS);
  }
  download(src);
  return true;
}

function download(src: string): void {
  active++;

  const image = new Image();
  const finish = () => {
    active--;
    next();
  };
  image.onload = () => {
    loaded.add(src);
    retained.push(image);
    if (retained.length > MAX_RETAINED) retained.shift();
    finish();
  };
  image.onerror = finish;
  image.src = src;
}

/** Downloads images ahead of time, a few at a time so the server is not flooded. */
export function preloadImages(sources: (string | undefined)[]): void {
  for (const src of sources) {
    if (src && !loaded.has(src)) pending.add(src);
  }
  // The oldest requests are the least likely to still be needed
  while (pending.size > MAX_PENDING) {
    const oldest = pending.values().next().value;
    if (oldest === undefined) break;
    pending.delete(oldest);
  }
  next();
}

/**
 * Replaces the list of images downloaded behind everything else (the posters of the grid on
 * screen). Returns a function that forgets it.
 */
export function preloadInBackground(sources: (string | undefined)[]): () => void {
  const list = sources.filter((src): src is string => !!src && !loaded.has(src));
  background = list;
  next();

  return () => {
    if (background === list) background = [];
  };
}
