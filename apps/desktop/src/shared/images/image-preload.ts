const MAX_CONCURRENT = 4;
const MAX_PENDING = 120;
/** Recently preloaded images kept referenced, so they stay in the memory of the webview. */
const MAX_RETAINED = 60;

const loaded = new Set<string>();
const pending = new Set<string>();
const retained: HTMLImageElement[] = [];
let active = 0;

/** An image that has already been loaded is shown without placeholder nor fade. */
export const isImageLoaded = (src: string | undefined): boolean => !!src && loaded.has(src);

export function markImageLoaded(src: string): void {
  loaded.add(src);
}

function next(): void {
  while (active < MAX_CONCURRENT) {
    const src = pending.values().next().value;
    if (src === undefined) return;
    pending.delete(src);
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
