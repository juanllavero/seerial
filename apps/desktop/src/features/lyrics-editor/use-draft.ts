import { fetchLyricFiles, useDeleteLyricFile, useSaveLyricFile } from '@seerial/api';
import type { LyricFile } from '@seerial/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  asSaved,
  type Draft,
  emptyDraft,
  filesVersion,
  followChange,
  hasLyrics,
  hasPendingWork,
  isDirty,
  loadDraft,
  saveDraft,
} from './draft';
import type { DraftView, UpdateDraft } from './types';
import { readWorkingCopy, removeWorkingCopy, writeWorkingCopy } from './working-copy';

const HISTORY_LIMIT = 300;
const COPY_DELAY_MS = 500;

interface Step {
  draft: Draft;
  view?: DraftView;
}

type StoredDraft = Omit<Draft, 'files'>;

export type SaveResult = 'saved' | 'clean' | 'empty' | 'busy' | 'failed';

const withoutFiles = ({ files: _files, ...rest }: Draft): StoredDraft => rest;

/**
 * The lyrics being edited: every change can be undone, from any screen, and the work in progress
 * is kept on the device, so closing the app halfway through a song loses nothing.
 */
export function useDraft(songId: string) {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const draftRef = useRef(draft);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  /** There were changes from another day that had not been saved */
  const [recovered, setRecovered] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const undoRef = useRef<Step[]>([]);
  const redoRef = useRef<Step[]>([]);
  const mergeRef = useRef<string | undefined>(undefined);
  /** The last version that is in the files, to go back to it when the changes are discarded */
  const savedRef = useRef<Draft>(draft);
  const copyTimer = useRef<number | undefined>(undefined);
  const closedRef = useRef(false);
  const copyKey = `lyrics:${songId}`;

  const put = useCallback((next: Draft) => {
    draftRef.current = next;
    setDraft(next);
  }, []);

  const saveFile = useSaveLyricFile(songId).mutateAsync;
  const removeFile = useDeleteLyricFile(songId).mutateAsync;

  useEffect(() => {
    let cancelled = false;
    loadDraft(songId)
      .then((loaded) => {
        if (cancelled) return;
        const copy = readWorkingCopy<StoredDraft>(copyKey, filesVersion(loaded.files));
        savedRef.current = loaded;
        put(copy ? { ...copy.data, files: loaded.files } : loaded);
        setRecovered(!!copy?.unsaved);
        setStatus('ready');
      })
      .catch(() => !cancelled && setStatus('error'));
    return () => {
      cancelled = true;
    };
  }, [copyKey, put, songId]);

  // ── The copy on the device

  const storeCopy = useCallback(
    (value: Draft) => {
      window.clearTimeout(copyTimer.current);
      const unsaved = isDirty(value);
      if (unsaved || hasPendingWork(value)) {
        writeWorkingCopy(copyKey, filesVersion(value.files), unsaved, withoutFiles(value));
      } else {
        removeWorkingCopy(copyKey);
      }
    },
    [copyKey],
  );

  useEffect(() => {
    if (status !== 'ready') return;
    copyTimer.current = window.setTimeout(() => storeCopy(draft), COPY_DELAY_MS);
    return () => window.clearTimeout(copyTimer.current);
  }, [draft, status, storeCopy]);

  // Leaving before the timer runs must not lose the last change
  useEffect(
    () => () => {
      if (status === 'ready' && !closedRef.current) storeCopy(draftRef.current);
    },
    [status, storeCopy],
  );

  /** Leaves the lyrics as they were the last time they were saved */
  const discard = useCallback(() => {
    closedRef.current = true;
    storeCopy(savedRef.current);
  }, [storeCopy]);

  // ── Changes

  const update = useCallback<UpdateDraft>(
    (change, { view, merge } = {}) => {
      const previous = draftRef.current;
      const changed = change(previous);
      if (changed === previous) return;
      // Small steps of the same adjustment (holding a key) are undone at once
      if (!merge || merge !== mergeRef.current) {
        undoRef.current.push({ draft: previous, view });
        if (undoRef.current.length > HISTORY_LIMIT) undoRef.current.shift();
      }
      mergeRef.current = merge;
      redoRef.current = [];
      put(followChange(previous, changed));
    },
    [put],
  );

  /**
   * Goes back or forward one change. Returns the step, with the place it was made from. With
   * `forget`, the change that is undone is not offered again.
   */
  const travel = useCallback(
    (direction: 'undo' | 'redo', forget = false): Step | null => {
      const from = direction === 'undo' ? undoRef.current : redoRef.current;
      const to = direction === 'undo' ? redoRef.current : undoRef.current;
      const step = from.pop();
      if (!step) return null;
      mergeRef.current = undefined;
      if (!forget) to.push({ draft: draftRef.current, view: step.view });
      put(step.draft);
      return step;
    },
    [put],
  );

  // ── Saving

  const save = useCallback(async (): Promise<SaveResult> => {
    if (savingRef.current) return 'busy';
    const target = draftRef.current;
    if (!isDirty(target)) return 'clean';
    if (!hasLyrics(target)) return 'empty';
    savingRef.current = true;
    setSaving(true);
    try {
      await saveDraft(target, saveFile, removeFile);
      const files: LyricFile[] = await fetchLyricFiles(songId);
      const written = asSaved(target, files);
      savedRef.current = written;
      // Whatever was changed while it was being written still has to be saved
      const current = draftRef.current;
      put(current === target ? written : { ...current, files, sourceFormat: written.sourceFormat });
      // Any other version is now different from what the files have
      for (const history of [undoRef.current, redoRef.current]) {
        for (const step of history) {
          step.draft = {
            ...step.draft,
            files,
            sourceFormat: written.sourceFormat,
            originalDirty: true,
            translations: step.draft.translations.map((t) => ({ ...t, dirty: true })),
          };
        }
      }
      return 'saved';
    } catch {
      return 'failed';
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [put, removeFile, saveFile, songId]);

  return { draft, draftRef, status, recovered, saving, update, travel, save, discard };
}
