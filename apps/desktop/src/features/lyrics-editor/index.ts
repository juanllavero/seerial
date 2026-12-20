export { default as LyricsEditorPage } from './lyrics-editor-page';

/** Where the editor of the lyrics of a song lives. */
export const lyricsEditorPath = (songId: string) => `/lyrics-editor/${songId}`;
