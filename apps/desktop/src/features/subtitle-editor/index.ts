export { default as SubtitleEditorPage } from './subtitle-editor-page';

/** Where the editor of the SRT subtitles of a video lives. */
export function getSubtitleEditorPath(params: {
  path: string;
  title: string;
  collectionId?: string;
  albumId?: string;
  playlistId?: string;
  videoId?: string;
}): string {
  const query = new URLSearchParams({ path: params.path, title: params.title });
  for (const key of ['collectionId', 'albumId', 'playlistId', 'videoId'] as const) {
    const value = params[key];
    if (value) query.set(key, value);
  }
  return `/subtitle-editor?${query}`;
}
