import { fetchLyricFileContent, fetchLyricFiles } from '@seerial/api';
import {
  emptyDoc,
  isPending,
  isSyllableLine,
  joinWithNext,
  type LyricFile,
  type LyricFileRef,
  type LyricsDoc,
  lineSyncState,
  lineText,
  parseLrcDoc,
  parseTranslationTexts,
  parseTtmlDoc,
  renumberLines,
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
  /** The original (and its pronunciation) changed */
  originalDirty: boolean;
}

export function emptyDraft(): Draft {
  return {
    doc: emptyDoc(),
    format: 'ttml',
    sourceFormat: null,
    pronunciationStorage: 'inline',
    translations: [],
    files: [],
    originalDirty: false,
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

    // Each line has an id of its own while it is edited: the translations follow it
    draft.doc = renumberLines(draft.doc);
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

export function pronunciationCount(doc: LyricsDoc): number {
  return translatableLines(doc).filter((l) => l.pronunciation?.text.trim()).length;
}

/** Translations that were there when it was loaded and are not any more */
function removedTranslations(draft: Draft): LyricFile[] {
  return draft.files.filter(
    (f) =>
      f.role === 'translation' &&
      !draft.translations.some((t) => t.language.toLowerCase() === f.language?.toLowerCase()),
  );
}

export function isDirty(draft: Draft): boolean {
  return (
    draft.originalDirty ||
    draft.translations.some((t) => t.dirty) ||
    removedTranslations(draft).length > 0
  );
}

/** Does it have something the files cannot hold: syllables or voices still waiting for a time? */
export function hasPendingWork(draft: Draft): boolean {
  return draft.doc.lines.some(
    (l) =>
      (isSyllableLine(l) && isPending(lineSyncState(l, 'syllable'))) ||
      isPending(lineSyncState(l, 'background')),
  );
}

/** Identifies the files a draft was loaded from */
export function filesVersion(files: LyricFile[]): string {
  return files
    .map((f) => `${f.fileName}:${f.size}:${f.modifiedAt}`)
    .sort()
    .join('|');
}

/**
 * Notes what a change of the lyrics brings along: the original has to be written, and each text of
 * the translations stays with its line when lines are added, removed, cut or joined.
 */
export function followChange(previous: Draft, next: Draft): Draft {
  if (next.doc === previous.doc && next.format === previous.format) return next;
  const before = translatableLines(previous.doc).map((l) => l.id);
  const after = translatableLines(next.doc).map((l) => l.id);
  const sameLines = before.length === after.length && before.every((id, i) => id === after[i]);
  if (sameLines || next.translations !== previous.translations) {
    return { ...next, originalDirty: true };
  }

  return {
    ...next,
    originalDirty: true,
    translations: next.translations.map((translation) => {
      const byId = new Map(before.map((id, i) => [id, translation.texts[i] ?? '']));
      return { ...translation, texts: after.map((id) => byId.get(id) ?? ''), dirty: true };
    }),
  };
}

/** Joins a line with the next one, and their translations too */
export function joinDraftLines(draft: Draft, index: number): Draft {
  const doc = joinWithNext(draft.doc, index);
  if (doc === draft.doc) return draft;
  const lines = translatableLines(draft.doc);
  const at = lines.indexOf(draft.doc.lines[index]);
  const other = lines.indexOf(draft.doc.lines[index + 1]);
  if (at < 0 || other < 0) return { ...draft, doc };
  return {
    ...draft,
    doc,
    translations: draft.translations.map((translation) => {
      const texts = lines.map((_, i) => translation.texts[i] ?? '');
      texts[at] = [texts[at], texts[other]].filter((x) => x && x !== '♪').join(' ');
      texts.splice(other, 1);
      return { ...translation, texts, dirty: true };
    }),
  };
}

/** Writes what changed */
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

  // Their times come from the lines of the original
  for (const translation of draft.translations.filter((t) => t.dirty || draft.originalDirty)) {
    await save({
      format: 'lrc',
      role: 'translation',
      language: translation.language,
      content: serializeTranslation(draft.doc, translation.texts),
    });
  }

  for (const { format: fileFormat, role, language } of removedTranslations(draft)) {
    await remove({ format: fileFormat, role, language });
  }
}

/** The draft once it is written: nothing pending, and what the files cannot hold is still there */
export function asSaved(draft: Draft, files: LyricFile[]): Draft {
  const format = effectiveFormat(draft);
  return {
    ...draft,
    files,
    format,
    sourceFormat: draft.originalDirty ? format : draft.sourceFormat,
    pronunciationStorage: format === 'ttml' ? 'inline' : draft.pronunciationStorage,
    originalDirty: false,
    translations: draft.translations.map((t) => ({ ...t, dirty: false })),
  };
}
