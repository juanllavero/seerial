import {
  applyLineEdit,
  applyPronPiecesEditable,
  canMarkSilence,
  clearLineTimes,
  copyLineTimes,
  countPronPieces,
  cutLine,
  type DocLine,
  docFromPlainText,
  earliestMark,
  findSyncedTwin,
  findSyncLine,
  firstPendingPiece,
  hasPieces,
  insertLine,
  isPending,
  isSyllableLine,
  type LyricsDoc,
  lineAt,
  lineEditText,
  lineSyncState,
  lineText,
  markSilence,
  markSlot,
  nudgeLine,
  nudgeSlot,
  pronPiecesToEditable,
  removeLine,
  resolveLineEnd,
  type SyncSlot,
  type SyncTarget,
  setLinePronunciation,
  shiftDoc,
  slotCount,
  slotTime,
  spreadSplit,
  syncPieces,
  timeBefore,
} from '@seerial/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { joinDraftLines } from './draft';
import type { DraftView, ScreenProps } from './types';
import type { useDraft } from './use-draft';
import { loadLatencyMs, MAX_LATENCY_MS, saveLatencyMs } from './use-sync-player';

/**
 * `idle`: the lyrics are browsed, corrected and listened to. `sync`: the song plays and each tap
 * marks a time. The rest are things done for a moment, with the song paused.
 */
export type StudioMode = 'idle' | 'sync' | 'edit' | 'pron' | 'bulk' | 'shift' | 'menu';

const TARGET_KEY = 'lyrics-editor-target';
/** Seconds heard before the point where the taps start */
const LEAD_IN_S = 2.5;
const REWIND_S = 1.2;
/** Seconds heard before a syllable when listening from it */
const LISTEN_LEAD_S = 0.4;
const LOOP_TAIL_S = 0.4;
const FOLLOW_MS = 40;
export const NUDGE_S = 0.05;

export const EMPTY_VIEW: DraftView = { line: 0, piece: 0, target: 'syllable', silence: false };

function loadTarget(): SyncTarget {
  return window.localStorage.getItem(TARGET_KEY) === 'line' ? 'line' : 'syllable';
}

/** Where to start working: the first place that waits for its time */
export function initialView(doc: LyricsDoc): DraftView {
  const target = loadTarget();
  const line = findSyncLine(doc, target, 0, isPending);
  if (line < 0) return { ...EMPTY_VIEW, target };
  return { ...EMPTY_VIEW, target, line, piece: firstPendingPiece(doc.lines[line], target) };
}

interface StudioProps extends Pick<ScreenProps, 'draftRef' | 'update' | 'player' | 'notify'> {
  travel: ReturnType<typeof useDraft>['travel'];
  startView: DraftView;
  onView: (view: DraftView) => void;
}

const pronunciationOf = (line: DocLine) =>
  hasPieces(line) ? pronPiecesToEditable(line) : (line.pronunciation?.text ?? '');

/** Everything that can be done in the studio. The keys and the drawing are in `studio.tsx`. */
export function useStudio({
  draftRef,
  update,
  travel,
  player,
  notify,
  startView,
  onView,
}: StudioProps) {
  const { t } = useTranslation();
  const [view, setViewState] = useState<DraftView>(() => ({
    ...startView,
    // Lines may have gone away while another tab was open
    line: Math.max(0, Math.min(startView.line, draftRef.current.doc.lines.length - 1)),
  }));
  // The keys can come faster than the screen is drawn: what they act on is always the latest
  const viewRef = useRef(view);
  const [mode, setModeState] = useState<StudioMode>('idle');
  const modeRef = useRef<StudioMode>('idle');
  const [latency, setLatency] = useState(loadLatencyMs);
  const [loop, setLoop] = useState(false);
  const [text, setText] = useState('');
  const [shift, setShift] = useState(0);
  /** Sync again the lines that were already synced, instead of stopping at them */
  const [overwriting, setOverwriting] = useState(false);
  const overwriteRef = useRef(false);
  /** Where the song was when it was paused on a line: a line without times goes on from there */
  const anchorRef = useRef<{ line: number; time: number } | null>(null);
  /** What to go back to when the text being written is accepted */
  const returnRef = useRef<{ to: 'sync' | 'listen' | null; slot: SyncSlot }>({
    to: null,
    slot: { line: 0, piece: 0 },
  });
  const openedTextRef = useRef('');
  const isNewRef = useRef(false);
  const newLinesRef = useRef(0);

  const getDoc = useCallback(() => draftRef.current.doc, [draftRef]);

  const setView = useCallback(
    (next: Partial<DraftView>) => {
      viewRef.current = { ...viewRef.current, silence: false, ...next };
      setViewState(viewRef.current);
      onView(viewRef.current);
    },
    [onView],
  );

  const setMode = useCallback((next: StudioMode) => {
    modeRef.current = next;
    setModeState(next);
  }, []);

  const changeDoc = useCallback(
    (change: (doc: LyricsDoc) => LyricsDoc, merge?: string) => {
      update(
        (draft) => {
          const doc = change(draft.doc);
          return doc === draft.doc ? draft : { ...draft, doc };
        },
        { view: viewRef.current, merge },
      );
    },
    [update],
  );

  useEffect(() => () => void player.pause(), [player.pause]);

  // ── The song

  /** The time a place of the lyrics is at or, without one, the closest thing to it */
  const timeOf = useCallback(
    ({ line, piece }: SyncSlot): number => {
      const doc = getDoc();
      const { target } = viewRef.current;
      for (let p = piece; p >= 0; p--) {
        const time = slotTime(doc, { line, piece: p }, target);
        if (time !== null) return time;
      }
      if (anchorRef.current?.line === line) return anchorRef.current.time;
      return doc.lines[line]?.start ?? timeBefore(doc, line) ?? 0;
    },
    [getDoc],
  );

  const pause = useCallback(() => {
    anchorRef.current = { line: viewRef.current.line, time: player.now() };
    void player.pause();
  }, [player]);

  /** Puts the song right before the cursor, so that listening starts there */
  const cue = useCallback(() => {
    if (!player.isReady) return;
    const at = timeOf(viewRef.current) - LISTEN_LEAD_S;
    if (player.isPlaying) void player.play(at);
    else void player.seek(at);
  }, [player, timeOf]);

  const toggleListen = useCallback(() => {
    if (player.isPlaying) pause();
    else if (player.isReady) void player.play();
    else notify(t('leSongLoading'));
  }, [notify, pause, player, t]);

  const jumpBy = useCallback(
    (seconds: number) => {
      const to = Math.max(0, player.now() + seconds);
      if (!player.isPlaying) anchorRef.current = { line: viewRef.current.line, time: to };
      void player.seek(to);
    },
    [player],
  );

  const seekTo = useCallback(
    (time: number) => {
      const found = lineAt(getDoc(), time);
      if (modeRef.current === 'idle' && found >= 0) setView({ line: found, piece: 0 });
      anchorRef.current = { line: viewRef.current.line, time };
      void player.seek(time);
    },
    [getDoc, player, setView],
  );

  // While the song is listened to, the cursor goes with it: pausing leaves it on what was sounding
  const listening = mode === 'idle' && player.isPlaying;
  useEffect(() => {
    if (!listening) return;
    const timer = window.setInterval(() => {
      const doc = getDoc();
      const time = player.now();
      const { line, piece, target } = viewRef.current;

      if (loop) {
        const start = doc.lines[line]?.start ?? null;
        const end = start === null ? null : resolveLineEnd(doc.lines, line);
        if (start !== null && end !== null && time > end + LOOP_TAIL_S) {
          void player.seek(start - LISTEN_LEAD_S);
          return;
        }
      }
      const at = loop ? line : lineAt(doc, time);
      if (at < 0) return;
      let sounding = 0;
      for (let p = 0; p < slotCount(doc.lines[at], target); p++) {
        const start = slotTime(doc, { line: at, piece: p }, target);
        if (start !== null && start <= time) sounding = p;
      }
      if (at !== line || sounding !== piece) setView({ line: at, piece: sounding });
    }, FOLLOW_MS);
    return () => window.clearInterval(timer);
  }, [getDoc, listening, loop, player, setView]);

  // ── The cursor

  const selectSlot = useCallback(
    (line: number, piece = 0) => {
      const { lines } = getDoc();
      if (lines.length === 0) return;
      const at = Math.max(0, Math.min(lines.length - 1, line));
      const last = Math.max(0, slotCount(lines[at], viewRef.current.target) - 1);
      setView({ line: at, piece: Math.max(0, Math.min(last, piece)) });
      cue();
    },
    [cue, getDoc, setView],
  );

  /** One syllable forward or back, going on to the line next to it at the ends */
  const stepPiece = useCallback(
    (direction: 1 | -1) => {
      const { lines } = getDoc();
      const { line, piece, target } = viewRef.current;
      const to = piece + direction;
      if (to < 0) {
        if (line > 0) selectSlot(line - 1, slotCount(lines[line - 1], target) - 1);
      } else if (to >= slotCount(lines[line], target)) {
        if (line < lines.length - 1) selectSlot(line + 1, 0);
      } else selectSlot(line, to);
    },
    [getDoc, selectSlot],
  );

  const goToPending = useCallback(() => {
    const doc = getDoc();
    const { line, target } = viewRef.current;
    let found = findSyncLine(doc, target, line + 1, isPending);
    if (found < 0) found = findSyncLine(doc, target, 0, isPending);
    if (found < 0) {
      notify(t('leNothingPending'));
      return;
    }
    selectSlot(found, firstPendingPiece(doc.lines[found], target));
  }, [getDoc, notify, selectSlot, t]);

  const cycleTarget = useCallback(
    (direction: 1 | -1 = 1) => {
      const hasVoices = getDoc().lines.some((l) => l.background.length > 0);
      const targets: SyncTarget[] = [
        'syllable',
        'line',
        ...(hasVoices ? ['background' as const] : []),
      ];
      const at = targets.indexOf(viewRef.current.target);
      const target = targets[(at + direction + targets.length) % targets.length];
      if (target !== 'background') window.localStorage.setItem(TARGET_KEY, target);
      setView({ target, piece: 0 });
    },
    [getDoc, setView],
  );

  // ── Syncing

  /** Plays the song and waits for the taps from a slot on */
  const startSync = useCallback(
    (slot: SyncSlot, overwrite = false) => {
      if (!player.isReady) {
        notify(t('leSongLoading'));
        return;
      }
      const doc = getDoc();
      const { target } = viewRef.current;
      const line = findSyncLine(doc, target, slot.line);
      if (line < 0) {
        notify(t('leNothingToSync'));
        return;
      }
      // What comes before in the line has to be sung first
      const pending = firstPendingPiece(doc.lines[line], target);
      const wanted = line === slot.line ? slot.piece : 0;
      const piece = pending >= 0 ? Math.min(pending, wanted) : wanted;

      let from = timeOf({ line, piece }) - LEAD_IN_S;
      if (piece > 0) {
        // Halfway through a line it is heard from its start, unless that is far away
        const start = timeOf({ line, piece: 0 });
        const previous = timeOf({ line, piece: piece - 1 });
        from = Math.max(Math.min(start - 0.8, previous - 1.5), previous - 4);
      }
      overwriteRef.current = overwrite;
      setOverwriting(overwrite);
      // A silence that was marked before stopping is still there
      const pieces = syncPieces(doc.lines[line], target);
      const silence = pieces[piece]?.start === null && (pieces[piece - 1]?.end ?? null) !== null;
      setView({ line, piece, silence });
      setMode('sync');
      void player.play(Math.max(0, from), 'sync');
    },
    [getDoc, notify, player, setMode, setView, t, timeOf],
  );

  /** Stops syncing. The cursor stays on what was waiting for its tap, so `S` goes on from there. */
  const stopSync = useCallback(() => {
    pause();
    setMode('idle');
  }, [pause, setMode]);

  /** Stops with the cursor on a line that has just been synced, ready to be listened to */
  const finishAt = useCallback(
    (line: number, message: string) => {
      void player.pause();
      setMode('idle');
      setView({ line, piece: 0 });
      void player.seek(timeOf({ line, piece: 0 }) - LISTEN_LEAD_S);
      notify(message);
    },
    [notify, player, setMode, setView, timeOf],
  );

  /** The line is finished: on to the next one, stopping at one that is already synced */
  const nextLine = useCallback(
    (line: number) => {
      const doc = getDoc();
      const next = findSyncLine(doc, viewRef.current.target, line + 1);
      if (next < 0) {
        finishAt(line, t('leSyncDone'));
        return;
      }
      const state = lineSyncState(doc.lines[next], viewRef.current.target);
      if (state === 'done' && !overwriteRef.current) {
        finishAt(line, t('leSyncStopped'));
        return;
      }
      setView({ line: next, piece: 0 });
    },
    [finishAt, getDoc, setView, t],
  );

  const tapTime = useCallback(
    () => Math.max(0, player.now() - (latency / 1000) * player.speed),
    [latency, player],
  );

  /** The song has not got yet to the place that waits for its tap: it plays from a bit before */
  const isTooEarly = useCallback(
    (time: number) => {
      const earliest = earliestMark(getDoc(), viewRef.current, viewRef.current.target);
      if (earliest === null || time > earliest) return false;
      notify(t('leTooEarly'));
      return true;
    },
    [getDoc, notify, t],
  );

  /** A syllable starts now (or the line ends, when that is what is waiting) */
  const tap = useCallback(() => {
    if (!player.isPlaying) return;
    const { line, piece, target, silence } = viewRef.current;
    const time = tapTime();
    if (isTooEarly(time)) return;
    changeDoc((doc) => markSlot(doc, { line, piece }, time, target, silence));
    if (piece + 1 < slotCount(getDoc().lines[line], target)) setView({ piece: piece + 1 });
    else nextLine(line);
  }, [changeDoc, getDoc, isTooEarly, nextLine, player.isPlaying, setView, tapTime]);

  /**
   * The voice stops now. After a word, a silence until the next one; at the end of a line, the
   * next one starts at the same moment.
   */
  const tapStop = useCallback(() => {
    if (!player.isPlaying) return;
    const { line, piece, target } = viewRef.current;
    const slot = { line, piece };
    const doc = getDoc();
    const time = tapTime();
    if (isTooEarly(time)) return;

    if (target !== 'line' && piece === slotCount(doc.lines[line], target) - 1) {
      const next = findSyncLine(doc, target, line + 1);
      const chained =
        next >= 0 && (overwriteRef.current || lineSyncState(doc.lines[next], target) !== 'done');
      if (!chained) {
        tap();
        return;
      }
      changeDoc((d) =>
        markSlot(markSlot(d, slot, time, target), { line: next, piece: 0 }, time, target),
      );
      setView({ line: next, piece: 1 });
      return;
    }
    if (!canMarkSilence(doc, slot, target)) {
      notify(t('leNoGapHere'));
      return;
    }
    changeDoc((d) => markSilence(d, slot, time, target));
    setView({ silence: true });
  }, [changeDoc, getDoc, isTooEarly, notify, player.isPlaying, setView, t, tap, tapTime]);

  /** Sings the line again from its start or, when it has not begun, the one before it */
  const restartLine = useCallback(() => {
    const doc = getDoc();
    const { target, piece } = viewRef.current;
    let { line } = viewRef.current;
    if (piece === 0) {
      let previous = line - 1;
      while (previous >= 0 && lineSyncState(doc.lines[previous], target) === 'empty') previous--;
      if (previous >= 0) line = previous;
    }
    const from = timeOf({ line, piece: 0 }) - REWIND_S;
    setView({ line, piece: 0 });
    void player.play(Math.max(0, from), 'sync');
  }, [getDoc, player, setView, timeOf]);

  /** The words were already sung somewhere else: the line is timed at once, like that one */
  const applyTwin = useCallback(() => {
    const doc = getDoc();
    const { line, target } = viewRef.current;
    const twin = target === 'syllable' ? findSyncedTwin(doc, line) : -1;
    if (twin < 0) {
      notify(t('leNoTwin'));
      return;
    }
    const syncing = modeRef.current === 'sync';
    if (syncing && !player.isPlaying) return;
    const start = syncing ? tapTime() : timeOf({ line, piece: 0 });
    if (syncing && isTooEarly(start)) return;
    changeDoc((d) => copyLineTimes(d, twin, line, start));
    notify(t('leTwinCopied', { line: twin + 1 }));
    if (syncing) nextLine(line);
    else {
      setView({ piece: 0 });
      cue();
    }
  }, [
    changeDoc,
    cue,
    getDoc,
    isTooEarly,
    nextLine,
    notify,
    player.isPlaying,
    setView,
    t,
    tapTime,
    timeOf,
  ]);

  // ── History

  const history = useCallback(
    (direction: 'undo' | 'redo') => {
      // The text being written has its own history
      if (!['idle', 'sync'].includes(modeRef.current)) return;
      const before = getDoc();
      const step = travel(direction);
      if (!step) {
        notify(t(direction === 'undo' ? 'leNothingToUndo' : 'leNothingToRedo'));
        return;
      }
      const lastLine = Math.max(0, getDoc().lines.length - 1);
      const place = step.view ?? viewRef.current;
      setView({ ...place, line: Math.min(place.line, lastLine) });
      if (modeRef.current === 'sync') {
        const undone = slotTime(before, place, place.target) ?? player.now();
        void player.play(Math.max(0, undone - REWIND_S), 'sync');
      } else cue();
    },
    [cue, getDoc, notify, player, setView, t, travel],
  );

  // ── Writing

  const splits = view.target !== 'line';

  const openText = useCallback((value: string, isNew: boolean) => {
    openedTextRef.current = value;
    isNewRef.current = isNew;
    setText(value);
  }, []);

  /** Stops whatever was going on, remembering it, to write something */
  const interrupt = useCallback(() => {
    const { line, piece } = viewRef.current;
    const to = modeRef.current === 'sync' ? 'sync' : player.isPlaying ? 'listen' : null;
    returnRef.current = { to, slot: { line, piece } };
    if (player.isPlaying) pause();
  }, [pause, player.isPlaying]);

  const openEdit = useCallback(
    (index = viewRef.current.line) => {
      const line = getDoc().lines[index];
      if (!line) return;
      interrupt();
      if (index !== viewRef.current.line) setView({ line: index, piece: 0 });
      openText(lineEditText(line, viewRef.current.target !== 'line').trim(), false);
      setMode('edit');
    },
    [getDoc, interrupt, openText, setMode, setView],
  );

  /**
   * A new line. While syncing it goes where the song is: before the line that was about to start,
   * or after the one being sung.
   */
  const addLine = useCallback(
    (above = false) => {
      const { lines } = getDoc();
      const { line, piece } = viewRef.current;
      const before = above || (modeRef.current === 'sync' && piece === 0);
      const at = lines.length === 0 ? 0 : before ? line : line + 1;
      interrupt();
      changeDoc((doc) => insertLine(doc, at), `new-line-${++newLinesRef.current}`);
      setView({ line: at, piece: 0 });
      openText('', true);
      setMode('edit');
    },
    [changeDoc, getDoc, interrupt, openText, setMode, setView],
  );

  /** Goes back to what was going on before writing */
  const goBack = useCallback(
    (edited: number, removed = false) => {
      const { to, slot } = returnRef.current;
      setMode('idle');
      if (to === null) return;
      if (to === 'listen') {
        void player.play(timeOf(viewRef.current) - LISTEN_LEAD_S);
        return;
      }
      const doc = getDoc();
      const { target } = viewRef.current;
      let { line, piece } = slot;
      if (line === edited && piece > 0) {
        // The syllables may be others now: it goes on from the first one without a time
        piece = removed ? 0 : firstPendingPiece(doc.lines[line], target);
        if (piece < 0) {
          line++;
          piece = 0;
        }
      }
      const next = findSyncLine(doc, target, line);
      if (next < 0) return;
      startSync({ line: next, piece: next === line ? piece : 0 }, overwriteRef.current);
    },
    [getDoc, player, setMode, startSync, timeOf],
  );

  const removeAt = useCallback(
    (index: number) => {
      changeDoc((doc) => removeLine(doc, index));
      setView({ line: Math.max(0, Math.min(index, getDoc().lines.length - 1)), piece: 0 });
    },
    [changeDoc, getDoc, setView],
  );

  const cancelText = useCallback(() => {
    setMode('idle');
    if (isNewRef.current) {
      // A line that was added and never written goes away as if it had not been added
      travel('undo', true);
      isNewRef.current = false;
      const { slot } = returnRef.current;
      setView({
        line: Math.min(slot.line, Math.max(0, getDoc().lines.length - 1)),
        piece: slot.piece,
      });
    }
  }, [getDoc, setMode, setView, travel]);

  /** Accepts the text. With `keepWriting`, opens the next line (a new one after the last). */
  const acceptText = useCallback(
    (value: string, keepWriting = false) => {
      const clean = value.trim();
      const { line, target } = viewRef.current;
      if (!clean) {
        if (isNewRef.current) cancelText();
        else removeAt(line);
        goBack(line, true);
        return;
      }
      // Adding the line and writing it are undone at once
      const merge = isNewRef.current ? `new-line-${newLinesRef.current}` : undefined;
      isNewRef.current = false;
      if (clean !== openedTextRef.current) {
        const split = target !== 'line';
        let alike = 0;
        changeDoc((doc) => {
          const old = doc.lines[line];
          const edited = applyLineEdit(old, clean, split);
          if (!edited) return doc;
          const next = { ...doc, lines: doc.lines.map((l, i) => (i === line ? edited : l)) };
          if (!split || lineText(old) !== lineText(edited)) return next;
          // Only the cut changed: a chorus that repeats is cut alike where it is not synced yet
          const spread = spreadSplit(next, line);
          alike = spread.count;
          return spread.doc;
        }, merge);
        if (alike > 0) notify(t('leSplitSpread', { count: alike }));
      }
      if (keepWriting) {
        const following = getDoc().lines[line + 1];
        if (following) {
          setView({ line: line + 1, piece: 0 });
          openText(lineEditText(following, target !== 'line').trim(), false);
        } else {
          changeDoc((doc) => insertLine(doc, line + 1), `new-line-${++newLinesRef.current}`);
          setView({ line: line + 1, piece: 0 });
          openText('', true);
        }
        return;
      }
      const pieces = slotCount(getDoc().lines[line], target);
      setView({ piece: Math.min(viewRef.current.piece, Math.max(0, pieces - 1)) });
      goBack(line);
    },
    [cancelText, changeDoc, getDoc, goBack, notify, openText, removeAt, setView, t],
  );

  const openPronunciation = useCallback(() => {
    const line = getDoc().lines[viewRef.current.line];
    if (!line) return;
    interrupt();
    openText(pronunciationOf(line), false);
    setMode('pron');
  }, [getDoc, interrupt, openText, setMode]);

  const acceptPronunciation = useCallback(
    (value: string) => {
      const { line } = viewRef.current;
      const current = getDoc().lines[line];
      const byPieces = isSyllableLine(current) && (hasPieces(current) || value.includes('/'));
      if (value.trim() !== openedTextRef.current.trim()) {
        const syllables = current.syllables.length;
        if (byPieces && value.trim() && countPronPieces(value) !== syllables) {
          notify(t('lePiecesMismatch', { pieces: countPronPieces(value), syllables }));
        }
        changeDoc((doc) => ({
          ...doc,
          lines: doc.lines.map((l, i) => {
            if (i !== line) return l;
            return byPieces ? applyPronPiecesEditable(l, value) : setLinePronunciation(l, value);
          }),
        }));
      }
      goBack(line);
    },
    [changeDoc, getDoc, goBack, notify, t],
  );

  const openBulk = useCallback(() => {
    if (player.isPlaying) pause();
    openText('', false);
    setMode('bulk');
  }, [openText, pause, player.isPlaying, setMode]);

  const acceptBulk = useCallback(
    (value: string) => {
      setMode('idle');
      const added = docFromPlainText(value).lines.map((l) => l.text);
      if (added.length === 0) return;
      const at = getDoc().lines.length === 0 ? 0 : viewRef.current.line + 1;
      changeDoc((doc) => added.reduce((d, line, i) => insertLine(d, at + i, line), doc));
      setView({ line: at, piece: 0 });
    },
    [changeDoc, getDoc, setMode, setView],
  );

  // ── Adjusting

  const nudge = useCallback(
    (direction: 1 | -1) => {
      const { line, piece, target } = viewRef.current;
      if (slotTime(getDoc(), { line, piece }, target) === null) {
        notify(t('leNoTimeYet'));
        return;
      }
      changeDoc(
        (doc) => nudgeSlot(doc, { line, piece }, direction * NUDGE_S, target),
        `nudge-${line}-${piece}`,
      );
      cue();
    },
    [changeDoc, cue, getDoc, notify, t],
  );

  const nudgeWhole = useCallback(
    (direction: 1 | -1) => {
      const { line } = viewRef.current;
      if (getDoc().lines[line]?.start == null) {
        notify(t('leNoTimeYet'));
        return;
      }
      changeDoc((doc) => nudgeLine(doc, line, direction * NUDGE_S), `move-${line}`);
      cue();
    },
    [changeDoc, cue, getDoc, notify, t],
  );

  const deleteLine = useCallback(() => {
    if (!getDoc().lines[viewRef.current.line]) return;
    removeAt(viewRef.current.line);
    notify(t('leLineDeleted'));
  }, [getDoc, notify, removeAt, t]);

  const clearTimes = useCallback(() => {
    const { line, target } = viewRef.current;
    changeDoc((doc) => clearLineTimes(doc, line, target));
    setView({ piece: 0 });
    notify(t('leTimesCleared'));
  }, [changeDoc, notify, setView, t]);

  const cut = useCallback(() => {
    const { line, piece, target } = viewRef.current;
    const current = getDoc().lines[line];
    if (
      !current ||
      target !== 'syllable' ||
      piece < 1 ||
      piece >= syncPieces(current, 'syllable').length
    ) {
      notify(t('leCutHint'));
      return;
    }
    changeDoc((doc) => cutLine(doc, line, piece));
    setView({ line: line + 1, piece: 0 });
  }, [changeDoc, getDoc, notify, setView, t]);

  const join = useCallback(() => {
    const { line } = viewRef.current;
    if (line + 1 >= getDoc().lines.length) return;
    update((draft) => joinDraftLines(draft, line), { view: viewRef.current });
    setView({ piece: 0 });
  }, [getDoc, setView, update]);

  const toggleVoice = useCallback(() => {
    const { line } = viewRef.current;
    changeDoc((doc) => ({
      ...doc,
      lines: doc.lines.map((l, i) =>
        i === line ? { ...l, agent: l.agent === 'v1' ? 'v2' : 'v1' } : l,
      ),
    }));
  }, [changeDoc]);

  const openShift = useCallback(() => {
    setShift(0);
    setMode('shift');
  }, [setMode]);

  /** Moves all the lyrics. The whole adjustment is one step of the history. */
  const changeShift = useCallback(
    (seconds: number) => {
      let applied = 0;
      changeDoc((doc) => {
        const moved = shiftDoc(doc, seconds);
        applied = moved.applied;
        return applied === 0 ? doc : moved.doc;
      }, 'shift');
      setShift((value) => Math.round((value + applied) * 1000) / 1000);
    },
    [changeDoc],
  );

  const cancelShift = useCallback(() => {
    if (shift !== 0) travel('undo');
    setMode('idle');
  }, [setMode, shift, travel]);

  const changeLatency = useCallback((ms: number) => {
    setLatency((value) => {
      const next = Math.max(0, Math.min(MAX_LATENCY_MS, value + ms));
      saveLatencyMs(next);
      return next;
    });
  }, []);

  return {
    view,
    mode,
    setMode,
    listening,
    latency,
    changeLatency,
    loop,
    toggleLoop: () => setLoop((value) => !value),
    overwriting,
    text,
    setText,
    splits,
    returnsTo: returnRef.current.to,
    shift,
    toggleListen,
    pause,
    jumpBy,
    seekTo,
    selectSlot,
    stepPiece,
    goToPending,
    cycleTarget,
    startSync,
    stopSync,
    tap,
    tapStop,
    restartLine,
    applyTwin,
    history,
    openEdit,
    addLine,
    acceptText,
    cancelText,
    openPronunciation,
    acceptPronunciation,
    openBulk,
    acceptBulk,
    nudge,
    nudgeWhole,
    deleteLine,
    clearTimes,
    cut,
    join,
    toggleVoice,
    openShift,
    changeShift,
    cancelShift,
  };
}

export type Studio = ReturnType<typeof useStudio>;
