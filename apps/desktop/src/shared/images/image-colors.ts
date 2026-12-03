/** Parameters of `GET /images/colors` for an image, `undefined` when there is no palette to get. */
export function buildImageColorsParams(
  imageSrc?: string,
): { url?: string; localPath?: string } | undefined {
  if (!imageSrc) return undefined;
  // Assets bundled with the client are not server files (no palette to extract)
  if (imageSrc.startsWith('/img/')) return undefined;
  if (imageSrc.startsWith('http')) return { url: imageSrc };
  if (imageSrc.startsWith('local')) return { localPath: imageSrc.replace('local', '') };
  return { localPath: imageSrc };
}
