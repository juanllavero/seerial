import { fetchLyricFileContent, fetchLyricFiles } from '@seerial/api';
import {
  emptyDoc,
  isSyllableLine,
  type LyricFile,
  type LyricFileRef,
  type LyricsDoc,
  lineText,
  parseLrcDoc,
  parseTranslationTexts,
  parseTtmlDoc,
  serializeLrc,
  serializeTranslation,
  serializeTtml,
  translatableLines,
} from '@seerial/domain';

export interface TranslationDraft {
  language: string;
  texts: string[];
  dirty: boolean;
}

/** Everything the editor changes before it is saved. */
export interface Draft {
  doc: LyricsDoc;
  /** The file the original lyrics are (or will be) in */
  format: 'ttml' | 'lrc';
  /** The format the original was loaded from (null when there was none) */
  sourceFormat: 'ttml' | 'lrc' | null;
  /** Where the pronunciation lives: inside the TTML, or in a `.pronunciation.lrc` next to an LRC */
  pronunciationStorage: 'inline' | 'lrc';
  translations: TranslationDraft[];
  /** Files that were there when it was loaded */
  files: LyricFile[];
  /** Files to delete when saving (e.g. the LRC that a TTML replaces) */
  removed: LyricFileRef[];
  /** The original (and its pronunciation) changed */
  originalDirty: boolean;
  /** How far the whole lyrics have been moved in this session, in seconds */
  shift: number;
}

export function emptyDraft(): Draft {
  return {
    doc: emptyDoc(),
    format: 'ttml',
    sourceFormat: null,
    pronunciationStorage: 'inline',
    translations: [],
    files: [],
    removed: [],
    originalDirty: false,
    shift: 0,
  };
}

export async function loadDraft(songId: string): Promise<Draft> {
  const files = await fetchLyricFiles(songId);
  const draft = emptyDraft();
  draft.files = files;

  const ttml = files.find((f) => f.role === 'original' && f.format === 'ttml');
  const lrc = files.find((f) => f.role === 'original' && f.format === 'lrc');
  const original = ttml ?? lrc;

  if (original) {
    const content = await fetchLyricFileContent(songId, original);
    draft.format = original.format;
    draft.doc = original.format === 'ttml' ? parseTtmlDoc(content) : parseLrcDoc(content);

    // A TTML without readable lines falls back to the LRC, as the server does
    if (original.format === 'ttml' && draft.doc.lines.length === 0 && lrc) {
      draft.format = 'lrc';
      draft.doc = parseLrcDoc(await fetchLyricFileContent(songId, lrc));
    }

    draft.sourceFormat = draft.format;

    if (draft.format === 'lrc') {
      const pron = files.find((f) => f.role === 'pronunciation');
      if (pron) {
        const texts = parseTranslationTexts(await fetchLyricFileContent(songId, pron));
        translatableLines(draft.doc).forEach((line, i) => {
          if (texts[i]) line.pronunciation = { text: texts[i] };
        });
        draft.pronunciationStorage = 'lrc';
      }
    }
  }

  for (const file of files.filter((f) => f.role === 'translation')) {
    const texts = parseTranslationTexts(await fetchLyricFileContent(songId, file));
    draft.translations.push({ language: file.language ?? '', texts, dirty: false });
  }

  return draft;
}

export function hasLyrics(draft: Draft): boolean {
  return draft.doc.lines.some((line) => lineText(line).trim());
}

/** What the original has that LRC cannot hold */
export function needsTtml(draft: Draft): boolean {
  return draft.doc.lines.some(
    (line) =>
      isSyllableLine(line) ||
      line.background.length > 0 ||
      line.agent === 'v2' ||
      (!!line.pronunciation?.text && draft.pronunciationStorage === 'inline'),
  );
}

export function effectiveFormat(draft: Draft): 'ttml' | 'lrc' {
  return draft.format === 'ttml' || needsTtml(draft) ? 'ttml' : 'lrc';
}

export type SyncLevel = 'none' | 'line' | 'syllable';

export function syncLevel(doc: LyricsDoc): SyncLevel {
  const lines = doc.lines.filter((l) => lineText(l).trim());
  if (lines.some((l) => isSyllableLine(l) && l.syllables.some((s) => s.start !== null))) {
    return 'syllable';
  }
  return lines.some((l) => l.start !== null) ? 'line' : 'none';
}

export function pronunciationCount(doc: LyricsDoc): number {
  return translatableLines(doc).filter((l) => l.pronunciation?.text.trim()).length;
}

export function isDirty(draft: Draft): boolean {
  return draft.originalDirty || draft.removed.length > 0 || draft.translations.some((t) => t.dirty);
}

/** Lines that are still waiting for a time, for the level of sync the lyrics have */
export function unsyncedCount(doc: LyricsDoc): number {
  const level = syncLevel(doc);
  if (level === 'none') return 0;
  return translatableLines(doc).filter(
    (l) =>
      l.start === null ||
      (level === 'syllable' && isSyllableLine(l) && l.syllables.some((s) => s.start === null)),
  ).length;
}

/** Writes what changed. Returns the files it wrote. */
export async function saveDraft(
  draft: Draft,
  save: (ref: LyricFileRef & { content: string }) => Promise<unknown>,
  remove: (ref: LyricFileRef) => Promise<unknown>,
): Promise<void> {
  const format = effectiveFormat(draft);

  if (draft.originalDirty && hasLyrics(draft)) {
    const content = format === 'ttml' ? serializeTtml(draft.doc) : serializeLrc(draft.doc);
    await save({ format, role: 'original', content });

    // The other format of the original would be stale
    const other = format === 'ttml' ? 'lrc' : 'ttml';
    if (
      draft.sourceFormat !== null &&
      draft.sourceFormat !== format &&
      draft.files.some((f) => f.role === 'original' && f.format === other)
    ) {
      await remove({ format: other, role: 'original' });
    }

    if (format === 'lrc' && draft.pronunciationStorage === 'lrc') {
      const texts = translatableLines(draft.doc).map((l) => l.pronunciation?.text ?? '');
      if (texts.some(Boolean)) {
        await save({
          format: 'lrc',
          role: 'pronunciation',
          content: serializeTranslation(draft.doc, texts),
        });
      }
    } else if (draft.files.some((f) => f.role === 'pronunciation')) {
      // It lives inside the TTML now
      await remove({ format: 'lrc', role: 'pronunciation' });
    }
  }

  for (const translation of draft.translations.filter((t) => t.dirty)) {
    await save({
      format: 'lrc',
      role: 'translation',
      language: translation.language,
      content: serializeTranslation(draft.doc, translation.texts),
    });
  }

  for (const ref of draft.removed) {
    // Already replaced by the save above
    if (ref.role === 'original' || ref.role === 'pronunciation') continue;
    await remove(ref);
  }
}
