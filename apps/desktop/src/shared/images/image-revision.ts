import { createWithEqualityFn } from 'zustand/traditional';

/**
 * The files behind an image address can be replaced. The revision goes in the address of the server
 * images: the disk cache checks with the server anything it has not checked since then, and the
 * webview does not answer with the copy it keeps. It starts with the app, so what was replaced
 * while it was closed is checked too.
 */
const useImageRevision = createWithEqualityFn(() => ({ revision: Date.now() }));

export function getImageRevision(): number {
  return useImageRevision.getState().revision;
}

export function bumpImageRevision(): void {
  useImageRevision.setState({ revision: Date.now() });
}

/** For what renders an image address: renders it again when the images may have changed. */
export function useImagesRevision(): number {
  return useImageRevision((state) => state.revision);
}
