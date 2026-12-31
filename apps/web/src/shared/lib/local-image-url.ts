/**
 * Address of an image stored by the server, resized to the width it is shown at (double of it, for
 * dense screens). The browser downloads and caches it as any image. `version` changes when the
 * server says that images were replaced, so they are asked again.
 */
export const localImageUrl = (path: string, width: number, version = 0) =>
  `/api/images/local?path=${encodeURIComponent(path)}&width=${width}${version ? `&v=${version}` : ''}`;
