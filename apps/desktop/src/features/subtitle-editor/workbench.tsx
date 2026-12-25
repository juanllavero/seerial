import {
  countUnsyncedCues,
  cueAt,
  cueProblem,
  cutCue,
  type EditCue,
  estimateCueDuration,
  formatSrtClock,
  gapAt,
  joinCues,
  resolveCueEnd,
  shiftEditCues,
} from '@seerial/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Chip,
  type KeyHint,
  KeyHints,
  KeyRow,
  type MenuItem,
  MenuPopup,
  Press,
} from '@/features/lyrics-editor/ui';
import {
  type EditorKey,
  letterOf,
  useEditorKeys,
  useEditorShortcuts,
} from '@/features/lyrics-editor/use-editor-keys';
import Timeline from './timeline';
import {
  loadLatencyMs,
  MAX_LATENCY_MS,
  type SubtitleVideo,
  saveLatencyMs,
} from './use-subtitle-video';

type Mode = 'idle' | 'sync' | 'edit' | 'menu' | 'confirm' | 'timing' | 'shift' | 'bulk';

interface Snapshot {
  cues: EditCue[];
  sel: number;
  showing: boolean;
}

/** A tap this much before the line above ends still counts, right after it */
const EARLY_S = 0.3;
const UNDO_LIMIT = 200;
const LEAD_IN_S = 2.5;
const REWIND_S = 1.5;
const MIN_STEP_S = 0.05;
const MIN_DURATION_S = 0.3;
const SEEK_S = 5;
const SEEK_BIG_S = 30;
const ROWS_BEFORE = 2;
const ROWS_AFTER = 3;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

interface WorkbenchProps {
  title: string;
  /** The language of the file: `es` */
  suffix: string;
  initialCues: EditCue[];
  video: SubtitleVideo;
  isDirty: (cues: EditCue[]) => boolean;
  onSave: (cues: EditCue[]) => Promise<boolean>;
  /** Notes the work in progress on the device */
  onKeep: (cues: EditCue[]) => void;
  /** Forgets the changes that were not saved */
  onDiscard: () => void;
  onChangeFile: () => void;
  onExit: () => void;
  notify: (message: string) => void;
}

/**
 * Where the subtitles are made: the video behind, the subtitles at the bottom. Paused, the lines
 * are browsed and edited; playing, they are synced: Enter shows a line and hides it.
 */
export default function Workbench({
  title,
  suffix,
  initialCues,
  video,
  isDirty,
  onSave,
  onKeep,
  onDiscard,
  onChangeFile,
  onExit,
  notify,
}: WorkbenchProps) {
  const { t } = useTranslation();
  const [cues, setCues] = useState<EditCue[]>(initialCues);
  const [sel, setSel] = useState(0);
  const [showing, setShowing] = useState(false);
  const [mode, setMode] = useState<Mode>('idle');
  const [menuIndex, setMenuIndex] = useState(0);
  const [latency, setLatency] = useState(loadLatencyMs);
  const [saving, setSaving] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [timing, setTiming] = useState({ start: 0, end: 0, field: 'start' as 'start' | 'end' });
  const [shift, setShift] = useState(0);
  const undoRef = useRef<Snapshot[]>([]);
  const redoRef = useRef<Snapshot[]>([]);
  const baseRef = useRef<EditCue[]>(initialCues);
  const isNewRef = useRef(false);
  /** The line to go on syncing from when the text being written is accepted */
  const syncAgainRef = useRef<number | null>(null);
  /** Sync again the lines that already have times, instead of stopping at them */
  const overwriteRef = useRef(false);
  const [leaving, setLeaving] = useState<'exit' | 'file'>('exit');
  const [confirmIndex, setConfirmIndex] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // The clock and the subtitle on screen follow the video
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((n) => n + 1), 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => void video.pause(), [video.pause]);

  const keepRef = useRef(onKeep);
  keepRef.current = onKeep;
  const discardedRef = useRef(false);
  const cuesRef = useRef(cues);
  cuesRef.current = cues;
  useEffect(() => {
    const timer = window.setTimeout(() => keepRef.current(cues), 500);
    return () => window.clearTimeout(timer);
  }, [cues]);
  // Leaving before the timer runs must not lose the last change
  useEffect(
    () => () => {
      if (!discardedRef.current) keepRef.current(cuesRef.current);
    },
    [],
  );

  const dirty = isDirty(cues);
  const unsynced = countUnsyncedCues(cues);
  const cue: EditCue | undefined = cues[sel];

  // ── Changes, with a way back

  const commit = useCallback(
    (next: EditCue[], nextSel = sel, nextShowing = showing) => {
      undoRef.current.push({ cues, sel, showing });
      if (undoRef.current.length > UNDO_LIMIT) undoRef.current.shift();
      redoRef.current = [];
      setCues(next);
      setSel(nextSel);
      setShowing(nextShowing);
    },
    [cues, sel, showing],
  );

  const restore = useCallback((snapshot: Snapshot) => {
    setCues(snapshot.cues);
    setSel(snapshot.sel);
    setShowing(snapshot.showing);
  }, []);

  const undo = useCallback(() => {
    const snapshot = undoRef.current.pop();
    if (!snapshot) {
      notify(t('seNothingToUndo'));
      return;
    }
    redoRef.current.push({ cues, sel, showing });
    restore(snapshot);
    if (mode === 'sync') {
      const at = snapshot.cues[snapshot.sel]?.start ?? video.now();
      void video.play(at - REWIND_S);
    } else {
      const start = snapshot.cues[snapshot.sel]?.start;
      if (start != null) void video.seek(start + 0.05);
    }
  }, [cues, mode, notify, restore, sel, showing, t, video]);

  const redo = useCallback(() => {
    const snapshot = redoRef.current.pop();
    if (!snapshot) {
      notify(t('seNothingToRedo'));
      return;
    }
    undoRef.current.push({ cues, sel, showing });
    restore(snapshot);
    const start = snapshot.cues[snapshot.sel]?.start;
    if (start != null) void video.seek(start + 0.05);
  }, [cues, notify, restore, sel, showing, t, video]);

  const select = useCallback(
    (index: number) => {
      const next = Math.max(0, Math.min(cues.length - 1, index));
      setSel(next);
      const start = cues[next]?.start;
      // The picture of the moment the line appears
      if (start != null) void video.seek(start + 0.05);
    },
    [cues, video],
  );

  /** Moves the video, without leaving the line being edited */
  const jump = useCallback(
    (delta: number) => {
      const to = Math.max(
        0,
        Math.min(video.duration || Number.POSITIVE_INFINITY, video.now() + delta),
      );
      void video.seek(to);
    },
    [video],
  );

  /** Plays and pauses the video to watch the subtitles as they are */
  const togglePreview = useCallback(() => {
    if (video.status !== 'ready') return;
    if (video.isPlaying) void video.pause();
    else void video.play();
  }, [video]);

  // While the video plays on its own, the selection follows the line on screen
  // biome-ignore lint/correctness/useExhaustiveDependencies: the clock of the screen drives it
  useEffect(() => {
    if (mode !== 'idle' || !video.isPlaying) return;
    const current = cueAt(cues, video.now());
    if (current >= 0 && current !== sel) setSel(current);
  }, [tick, mode, video.isPlaying]);

  // ── Syncing

  const tapTime = useCallback(() => {
    const raw = video.now() - (latency / 1000) * video.speed;
    const previous = cues[sel - 1];
    const floor = previous?.start == null ? 0 : previous.start + MIN_STEP_S;
    return round3(Math.max(floor, raw));
  }, [cues, latency, sel, video]);

  const finishSync = useCallback(() => {
    setMode('idle');
    setShowing(false);
    setSel((current) => Math.min(current, cues.length - 1));
    void video.pause();
    notify(t('seSyncDone'));
  }, [cues.length, notify, t, video]);

  const startCue = useCallback(
    (index: number, time: number, cuesBase: EditCue[] = cues) => {
      const next = cuesBase.slice();
      next[index] = { ...next[index], start: time, end: null };
      return next;
    },
    [cues],
  );

  /** The line that has just been synced is the last one to do: the next ones had their times */
  const stopAtSynced = useCallback(() => {
    setMode('idle');
    void video.pause();
    notify(t('seSyncStopped'));
  }, [notify, t, video]);

  const tap = useCallback(
    (chain: boolean) => {
      if (!cue || !video.isPlaying) return;
      const time = tapTime();

      if (!showing) {
        const previousEnd = sel > 0 ? resolveCueEnd(cues, sel - 1) : null;
        // The video plays from a bit before: the line above is still on screen
        if (previousEnd !== null && cues[sel - 1].end !== null && time < previousEnd - EARLY_S) {
          notify(t('seTooEarly'));
          return;
        }
        const end = cues[sel - 1]?.end ?? 0;
        commit(startCue(sel, Math.max(time, end)), sel, true);
        return;
      }

      const next = cues.slice();
      const start = next[sel].start ?? time;
      const following: EditCue | undefined = cues[sel + 1];
      const keepsNext = following?.start != null && !overwriteRef.current;
      let end = Math.max(time - (chain && !keepsNext ? 0.04 : 0), start + MIN_DURATION_S);
      // A line that is not being synced keeps its place: this one ends before it
      if (keepsNext && (following.start as number) > start + MIN_DURATION_S) {
        end = Math.min(end, following.start as number);
      }
      next[sel] = { ...next[sel], end: round3(end) };

      if (!following) {
        commit(next, sel, false);
        finishSync();
      } else if (keepsNext) {
        commit(next, sel, false);
        stopAtSynced();
      } else if (chain) commit(startCue(sel + 1, time, next), sel + 1, true);
      else commit(next, sel + 1, false);
    },
    [
      commit,
      cue,
      cues,
      finishSync,
      notify,
      sel,
      showing,
      startCue,
      stopAtSynced,
      t,
      tapTime,
      video.isPlaying,
    ],
  );

  /** Plays the video and waits for the taps from a line on */
  const syncFrom = useCallback(
    (index: number, list: EditCue[] = cues, overwrite = false) => {
      const target: EditCue | undefined = list[index];
      if (!target || video.status !== 'ready') return;
      overwriteRef.current = overwrite;
      setMode('sync');
      setShowing(false);
      setSel(index);
      void video.play(Math.max(0, (target.start ?? video.now()) - LEAD_IN_S));
    },
    [cues, video],
  );

  const pauseSync = useCallback(() => {
    void video.pause();
    setMode('idle');
    // A line shown when pausing keeps the end its text asks for, and the next one is pending
    if (showing) {
      setShowing(false);
      setSel((current) => Math.min(cues.length - 1, current + 1));
    }
  }, [cues.length, showing, video.pause]);

  const restartLine = useCallback(() => {
    const target = showing ? sel : Math.max(0, sel - 1);
    const reference = cues[target]?.start ?? video.now() - LEAD_IN_S;
    const next = cues.slice();
    next[target] = { ...next[target], start: null, end: null };
    commit(next, target, false);
    void video.play(Math.max(0, reference - REWIND_S));
  }, [commit, cues, sel, showing, video]);

  // ── Editing a line

  const openEdit = useCallback(
    (isNew: boolean) => {
      isNewRef.current = isNew;
      setDraftText(isNew ? '' : (cue?.text ?? ''));
      setMode('edit');
    },
    [cue],
  );

  useEffect(() => {
    if (mode === 'edit' || mode === 'bulk') inputRef.current?.focus();
  }, [mode]);

  /** What was going on before writing: the sync goes on from its line */
  const goOn = (list: EditCue[]) => {
    const index = syncAgainRef.current;
    syncAgainRef.current = null;
    if (index !== null && list.length > 0) {
      syncFrom(Math.min(index, list.length - 1), list, overwriteRef.current);
    }
  };

  const cleanText = (text: string) =>
    text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join('\n');

  /** Accepts the text. With `next`, goes on to the following line (a new one after the last). */
  const acceptEdit = (text: string, next = false) => {
    const clean = cleanText(text);
    // Adding the line and writing it are undone at once
    const wasNew = isNewRef.current;
    isNewRef.current = false;
    if (!clean && wasNew) {
      const again = syncAgainRef.current;
      const before = undoRef.current.at(-1)?.cues ?? [];
      isNewRef.current = true;
      cancelEdit();
      syncAgainRef.current = again;
      goOn(before);
      return;
    }
    if (!clean) {
      setMode('idle');
      const rest = cues.filter((_, i) => i !== sel);
      commit(rest, Math.max(0, Math.min(sel, rest.length - 1)), false);
      goOn(rest);
      return;
    }
    const changed = clean !== cue?.text;
    let list = cues;
    if (changed) {
      list = cues.slice();
      list[sel] = { ...list[sel], text: clean };
    }
    if (!next) {
      setMode('idle');
      if (changed && wasNew) setCues(list);
      else if (changed) commit(list);
      goOn(list);
      return;
    }

    if (changed && !wasNew) undoRef.current.push({ cues, sel, showing });
    redoRef.current = [];
    if (sel + 1 < list.length) {
      setCues(list);
      setSel(sel + 1);
      setDraftText(list[sel + 1].text);
    } else {
      // The step that adds the line is its own, so that cancelling it leaves the text just accepted
      undoRef.current.push({ cues: list, sel, showing });
      setCues([...list, { text: '', start: null, end: null }]);
      setSel(sel + 1);
      setDraftText('');
      isNewRef.current = true;
    }
  };

  /** Edits the line in focus while syncing: the video stops where it is */
  const editWhileSyncing = () => {
    void video.pause();
    setShowing(false);
    syncAgainRef.current = sel;
    openEdit(false);
  };

  const cancelEdit = () => {
    setMode('idle');
    // A line that was just added and never written goes away as if it had not been added
    if (isNewRef.current) {
      const snapshot = undoRef.current.pop();
      if (snapshot) restore(snapshot);
    }
    isNewRef.current = false;
    syncAgainRef.current = null;
  };

  const addAt = (index: number, start: number | null = null) => {
    const next = cues.slice();
    next.splice(index, 0, { text: '', start, end: null });
    commit(next, index, false);
    openEdit(true);
  };

  /** A new line below. With no subtitle on screen it appears right there. */
  const addBelow = () => {
    const index = cues.length === 0 ? 0 : sel + 1;
    // Only among lines with times: the ones being synced for the first time wait for theirs
    const among = cues.length > 0 && cues[sel]?.start != null && unsynced === 0;
    addAt(index, among ? gapAt(cues, index, video.now()) : null);
  };

  /** A line that was missing: before the one that was about to appear, or after the one on screen */
  const addWhileSyncing = () => {
    void video.pause();
    syncAgainRef.current = sel;
    addAt(showing ? sel + 1 : sel);
  };

  /** Sets the start or the end of the line to what is on screen right now */
  const setEdge = (edge: 'start' | 'end') => {
    if (!cue) return;
    const time = round3(video.now());
    if (edge === 'end' && (cue.start === null || time < cue.start + MIN_DURATION_S)) {
      notify(t('seEndBeforeStart'));
      return;
    }
    const next = cues.slice();
    next[sel] =
      edge === 'end'
        ? { ...cue, end: time }
        : { ...cue, start: time, end: cue.end !== null && cue.end > time ? cue.end : null };
    commit(next);
    notify(t(edge === 'start' ? 'seStartSet' : 'seEndSet', { time: formatSrtClock(time) }));
  };

  const cutHere = () => {
    const next = cutCue(cues, sel, video.now());
    if (next === cues) notify(t('seCutHint'));
    else commit(next, sel + 1);
  };

  const joinNext = () => {
    const next = joinCues(cues, sel);
    if (next !== cues) commit(next);
  };

  const deleteSelected = () => {
    if (!cue) return;
    const next = cues.filter((_, i) => i !== sel);
    commit(next, Math.max(0, Math.min(sel, next.length - 1)), false);
    notify(t('seLineDeleted'));
  };

  // ── Timing of one line, and of all of them

  const openTiming = () => {
    if (!cue) return;
    const start = cue.start ?? round3(video.now());
    const end = resolveCueEnd([{ ...cue, start }], 0) ?? start + estimateCueDuration(cue.text);
    setTiming({ start, end: round3(end), field: 'start' });
    setMode('timing');
  };

  const changeTiming = (delta: number) => {
    setTiming((current) => {
      const value = round3(Math.max(0, current[current.field] + delta));
      const next = { ...current, [current.field]: value };
      // A line lasts at least a moment
      if (current.field === 'start' && next.end < next.start + MIN_DURATION_S) {
        next.end = round3(next.start + MIN_DURATION_S);
      } else if (current.field === 'end' && next.end < next.start + MIN_DURATION_S) {
        next.end = round3(next.start + MIN_DURATION_S);
      }
      // The picture of the moment being set
      void video.seek(next[current.field] + (current.field === 'start' ? 0.05 : -0.05));
      return next;
    });
  };

  const acceptTiming = () => {
    const next = cues.slice();
    next[sel] = { ...next[sel], start: timing.start, end: timing.end };
    commit(next);
    setMode('idle');
  };

  const openShift = () => {
    baseRef.current = cues;
    setShift(0);
    setMode('shift');
  };

  const changeShift = (delta: number) => {
    const moved = shiftEditCues(baseRef.current, round3(shift + delta));
    setShift(moved.applied);
    setCues(moved.cues);
  };

  const acceptShift = () => {
    // The change is one step of the history: going back returns to what it was before
    undoRef.current.push({ cues: baseRef.current, sel, showing });
    redoRef.current = [];
    setMode('idle');
  };

  const cancelShift = () => {
    setCues(baseRef.current);
    setMode('idle');
  };

  // ── Saving and leaving

  const save = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    const ok = await onSave(cues);
    setSaving(false);
    notify(ok ? t('seSaved') : t('seSaveFailed'));
  }, [cues, notify, onSave, saving, t]);

  const leaveNow = useCallback(
    (kind: 'exit' | 'file') => {
      if (kind === 'exit') onExit();
      else onChangeFile();
    },
    [onChangeFile, onExit],
  );

  /** Leaves, asking first what to do with the changes when there are any */
  const requestLeave = useCallback(
    (kind: 'exit' | 'file') => {
      if (!dirty) {
        leaveNow(kind);
        return;
      }
      setLeaving(kind);
      setConfirmIndex(0);
      setMode('confirm');
    },
    [dirty, leaveNow],
  );

  const changeLatency = (ms: number) => {
    const next = Math.max(0, Math.min(MAX_LATENCY_MS, latency + ms));
    setLatency(next);
    saveLatencyMs(next);
  };

  // The items read what changes while the menu is open: built on each render
  const menuItems: MenuItem[] = [
    {
      id: 'save',
      label: saving ? t('seSaving') : t('seSave'),
      detail: dirty ? t('seSaveDirty') : t('seSaveClean'),
      shortcut: 'Ctrl+S',
      run: () => void save(),
    },
    {
      id: 'timing',
      label: t('seAdjustLine'),
      detail: t('seAdjustLineDetail'),
      shortcut: 'T',
      run: openTiming,
    },
    {
      id: 'shift',
      label: t('seShiftAll'),
      detail: t('seShiftAllDetail'),
      shortcut: 'D',
      run: openShift,
    },
    {
      id: 'overwrite',
      label: t('seOverwrite'),
      detail: t('seOverwriteDetail'),
      shortcut: '⇧ S',
      run: () => syncFrom(sel, cues, true),
    },
    { id: 'cut', label: t('seCut'), detail: t('seCutDetail'), shortcut: 'C', run: cutHere },
    { id: 'join', label: t('seJoin'), shortcut: 'J', run: joinNext },
    {
      id: 'bulk',
      label: t('seAddMany'),
      detail: t('seAddManyDetail'),
      run: () => {
        setDraftText('');
        setMode('bulk');
      },
    },
    {
      id: 'speed',
      label: t('seSpeed', { speed: `${video.speed}×` }),
      detail: t('seAdjustHint'),
      adjust: (direction) => video.changeSpeed(direction),
    },
    {
      id: 'latency',
      label: t('seLatency', { ms: latency }),
      detail: t('seLatencyDetail'),
      adjust: (direction) => changeLatency(direction * 10),
    },
    { id: 'file', label: t('seChangeFile'), run: () => requestLeave('file') },
    { id: 'exit', label: t('seExit'), shortcut: 'Esc', run: () => requestLeave('exit') },
  ];

  /** Asked when leaving with changes that are not saved */
  const confirmItems: MenuItem[] = [
    {
      id: 'save',
      label: leaving === 'exit' ? t('seSaveAndExit') : t('seSaveAndChange'),
      run: () => {
        setMode('idle');
        void (async () => {
          setSaving(true);
          const ok = await onSave(cues);
          setSaving(false);
          if (ok) leaveNow(leaving);
          else notify(t('seSaveFailed'));
        })();
      },
    },
    {
      id: 'discard',
      label: leaving === 'exit' ? t('seExitWithoutSaving') : t('seChangeWithoutSaving'),
      run: () => {
        setMode('idle');
        discardedRef.current = true;
        onDiscard();
        leaveNow(leaving);
      },
    },
    { id: 'keep', label: t('seKeepEditing'), run: () => setMode('idle') },
  ];

  const chooseMenu = (item: MenuItem) => {
    if (!item.run) return;
    if (item.id !== 'save') setMode('idle');
    item.run();
  };

  // ── Keys

  const bulkAccept = (text: string) => {
    const added = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l): EditCue => ({ text: l, start: null, end: null }));
    setMode('idle');
    if (added.length === 0) return;
    const next = cues.slice();
    next.splice(sel + 1, 0, ...added);
    commit(next, cues.length === 0 ? 0 : sel + 1, false);
  };

  const handleKey = (key: EditorKey, event: KeyboardEvent): boolean => {
    if (mode === 'sync') {
      switch (key) {
        case 'enter':
        case 'space':
          if (!event.repeat) tap(false);
          return true;
        case 'right':
          if (!event.repeat) tap(true);
          return true;
        case 'left':
        case 'delete':
          undo();
          return true;
        case 'up':
          restartLine();
          return true;
        case 'down':
        case 'back':
          pauseSync();
          return true;
        case 'pageup':
        case 'pagedown':
          jump(key === 'pagedown' ? SEEK_S : -SEEK_S);
          return true;
        case 'plus':
        case 'minus':
          video.changeSpeed(key === 'plus' ? 1 : -1);
          return true;
        case 'letter': {
          const letter = letterOf(event);
          if (letter === 'z') undo();
          else if (letter === 'r') restartLine();
          else if (letter === 'p') pauseSync();
          else if (letter === 'e') editWhileSyncing();
          else if (letter === 'n') addWhileSyncing();
          return true;
        }
        default:
          return false;
      }
    }

    if (mode === 'menu') {
      const item = menuItems[menuIndex];
      if (key === 'up' || key === 'down') {
        setMenuIndex(
          Math.max(0, Math.min(menuItems.length - 1, menuIndex + (key === 'down' ? 1 : -1))),
        );
      } else if (key === 'enter') {
        if (item) chooseMenu(item);
      } else if (key === 'plus' || key === 'minus' || key === 'left' || key === 'right') {
        const direction = key === 'plus' || key === 'right' ? 1 : -1;
        item?.adjust?.(direction);
      } else if (key === 'back') setMode('idle');
      return true;
    }

    if (mode === 'confirm') {
      if (key === 'up' || key === 'down') {
        setConfirmIndex(
          Math.max(0, Math.min(confirmItems.length - 1, confirmIndex + (key === 'down' ? 1 : -1))),
        );
      } else if (key === 'enter') confirmItems[confirmIndex]?.run?.();
      else if (key === 'back') setMode('idle');
      return true;
    }

    if (mode === 'timing') {
      if (key === 'up' || key === 'down') {
        setTiming((current) => ({ ...current, field: key === 'up' ? 'start' : 'end' }));
      } else if (key === 'left' || key === 'right') changeTiming(key === 'right' ? 0.1 : -0.1);
      else if (key === 'plus' || key === 'minus') changeTiming(key === 'plus' ? 1 : -1);
      else if (key === 'enter') acceptTiming();
      else if (key === 'back') setMode('idle');
      return true;
    }

    if (mode === 'shift') {
      if (key === 'left' || key === 'right') changeShift(key === 'right' ? 0.1 : -0.1);
      else if (key === 'plus' || key === 'minus') changeShift(key === 'plus' ? 1 : -1);
      else if (key === 'enter') acceptShift();
      else if (key === 'back') cancelShift();
      return true;
    }

    // Paused (or just watching the video)
    switch (key) {
      case 'up':
      case 'down':
        select(sel + (key === 'down' ? 1 : -1));
        return true;
      case 'pageup':
      case 'pagedown':
        select(sel + (key === 'pagedown' ? 5 : -5));
        return true;
      case 'home':
        select(0);
        return true;
      case 'end':
        select(cues.length - 1);
        return true;
      case 'enter':
        if (cue) openEdit(false);
        else addBelow();
        return true;
      case 'space':
        togglePreview();
        return true;
      case 'left':
      case 'right':
        jump((key === 'right' ? 1 : -1) * (event.shiftKey ? SEEK_BIG_S : SEEK_S));
        return true;
      case 'plus':
        addBelow();
        return true;
      case 'minus':
      case 'delete':
        deleteSelected();
        return true;
      case 'back':
        if (video.isPlaying) void video.pause();
        else requestLeave('exit');
        return true;
      case 'letter': {
        const letter = letterOf(event);
        if (letter === 'e' && cue) openEdit(false);
        else if (letter === 's') syncFrom(sel, cues, event.shiftKey);
        else if (letter === 'i') setEdge('start');
        else if (letter === 'o') setEdge('end');
        else if (letter === 'c') cutHere();
        else if (letter === 'j') joinNext();
        else if (letter === 'n') addBelow();
        else if (letter === 't') openTiming();
        else if (letter === 'd') openShift();
        else if (letter === 'm') {
          setMenuIndex(0);
          setMode('menu');
        }
        return true;
      }
      default:
        return false;
    }
  };

  useEditorKeys(handleKey, mode !== 'edit' && mode !== 'bulk');

  // Ctrl+S saves from anywhere (also while typing); Ctrl+Z / Ctrl+Y go back and forth in the changes
  useEditorShortcuts((shortcut) => {
    if (mode === 'confirm') return;
    if (shortcut === 'save') {
      if (dirty) void save();
      else notify(t('seSaveClean'));
    } else if (mode === 'idle') {
      if (shortcut === 'undo') undo();
      else redo();
    }
  });

  // ── What is drawn

  const position = video.now();
  const onScreen = mode === 'timing' || (mode === 'sync' && showing) ? sel : cueAt(cues, position);
  const shownText =
    mode === 'timing' || (mode === 'sync' && showing)
      ? cues[sel]?.text
      : mode === 'edit'
        ? undefined
        : cues[onScreen]?.text;

  const hints: KeyHint[] = (() => {
    switch (mode) {
      case 'sync':
        return [
          { keys: '←', label: t('seKeyUndo') },
          { keys: '↑', label: t('seKeyRestart') },
          { keys: 'E', label: t('seKeyEditText') },
          { keys: 'N', label: t('seKeyAdd') },
          { keys: 'P', label: t('seKeyPause') },
          { keys: '+ −', label: t('seKeySpeed') },
          { keys: 'Ctrl+S', label: t('seKeySave') },
        ];
      case 'confirm':
      case 'menu':
        return [
          { keys: '↑ ↓', label: t('seKeyMove') },
          { keys: 'Enter', label: t('seKeyChoose') },
          { keys: '+ −', label: t('seKeyAdjust') },
          { keys: 'Esc', label: t('seKeyClose') },
        ];
      case 'timing':
        return [
          { keys: '↑ ↓', label: t('seKeyStartEnd') },
          { keys: '← →', label: t('seKeyTenth') },
          { keys: '+ −', label: t('seKeySecond') },
          { keys: 'Enter', label: t('seKeyAccept') },
          { keys: 'Esc', label: t('seKeyCancel') },
        ];
      case 'shift':
        return [
          { keys: '← →', label: t('seKeyTenth') },
          { keys: '+ −', label: t('seKeySecond') },
          { keys: 'Enter', label: t('seKeyAccept') },
          { keys: 'Esc', label: t('seKeyCancel') },
        ];
      case 'edit':
        return [
          {
            keys: 'Enter',
            label: syncAgainRef.current === null ? t('seKeyAccept') : t('seKeyAcceptSync'),
          },
          { keys: 'Tab', label: t('seKeyNextLine') },
          { keys: '⇧ Enter', label: t('seKeyNewLine') },
          { keys: 'Esc', label: t('seKeyCancel') },
        ];
      case 'bulk':
        return [
          { keys: 'Ctrl+Enter', label: t('seKeyAddLines') },
          { keys: 'Esc', label: t('seKeyCancel') },
        ];
      default:
        return [
          { keys: '↑ ↓', label: t('seKeyMove') },
          { keys: 'Enter', label: t('seKeyEdit') },
          { keys: 'Space', label: video.isPlaying ? t('seKeyPause') : t('seKeyPlay') },
          { keys: 'S', label: t('seKeySync') },
          { keys: '← →', label: t('seKeySeek') },
          { keys: 'N', label: t('seKeyAdd') },
          { keys: t('leDelKey'), label: t('seKeyDelete') },
          { keys: 'I / O', label: t('seKeyEdges') },
          { keys: 'T', label: t('seKeyTiming') },
          { keys: 'Ctrl+Z', label: t('seKeyUndo') },
          { keys: 'M', label: t('seKeyMenu') },
          { keys: 'Esc', label: t('seKeyExit') },
        ];
    }
  })();

  const first = Math.max(
    0,
    Math.min(sel - ROWS_BEFORE, cues.length - (ROWS_BEFORE + ROWS_AFTER + 1)),
  );
  const rows = cues.slice(first, first + ROWS_BEFORE + ROWS_AFTER + 1);

  const timeLabel = (value: number | null) => (value === null ? '–' : formatSrtClock(value));

  return (
    <div className="pointer-events-none fixed inset-0 z-[1000] flex flex-col justify-between text-white">
      {/* Top: what is being edited */}
      <div className="bg-linear-to-b from-black/80 to-transparent px-[5dvh] pt-[2dvh] pb-[3dvh]">
        <div className="flex items-center justify-between gap-[3dvh]">
          <div className="min-w-0">
            <div className="truncate text-[3dvh] font-semibold">{title}</div>
            <div className="mt-[0.8dvh] flex flex-wrap items-center gap-[0.8dvh]">
              <Chip tone="accent">{suffix.toUpperCase()}</Chip>
              <Chip>{t('seLineCount', { count: cues.length })}</Chip>
              {unsynced > 0 && <Chip tone="warn">{t('sePendingLines', { count: unsynced })}</Chip>}
              {dirty && <Chip tone="warn">● {t('seUnsavedShort')}</Chip>}
              {saving && <Chip>{t('seSaving')}</Chip>}
            </div>
          </div>
          <div className="shrink-0 text-right tabular-nums">
            <div className="text-[2.6dvh] font-medium">
              {formatSrtClock(position)}
              <span className="text-white/50"> / {formatSrtClock(video.duration)}</span>
            </div>
            <div className="text-[1.8dvh] text-white/60">
              {video.status === 'loading'
                ? t('seVideoLoading')
                : video.status === 'error'
                  ? t('seVideoError')
                  : mode === 'sync'
                    ? `${t('seSyncing')} · ${video.speed}×${video.isPlaying ? '' : ` · ${t('sePaused')}`}`
                    : video.isPlaying
                      ? '▶'
                      : t('sePaused')}
            </div>
          </div>
        </div>
      </div>

      {/* The subtitle as it will be seen */}
      <div className="flex flex-1 items-end justify-center px-[10dvh] pb-[2dvh]">
        {shownText && (
          <div className="whitespace-pre-line rounded-[1dvh] bg-black/55 px-[2.4dvh] py-[0.8dvh] text-center text-[4dvh] font-medium leading-tight [text-shadow:0_0.2dvh_0.6dvh_black]">
            {shownText}
          </div>
        )}
      </div>

      {/* Bottom: the lines */}
      <div className="pointer-events-auto bg-black/80 backdrop-blur-md">
        {mode !== 'edit' && mode !== 'bulk' && (
          <Timeline
            cues={cues}
            position={mode === 'timing' ? timing.start : position}
            selected={sel}
            live={mode === 'sync' && showing ? sel : undefined}
            onSeek={(time) => void video.seek(time)}
          />
        )}
        {mode === 'sync' && cue && (
          <div className="flex items-stretch gap-[2.4dvh] border-b border-white/10 px-[5dvh] py-[0.9dvh]">
            <div
              className={`flex w-[27dvh] shrink-0 flex-col justify-center rounded-[1.2dvh] px-[2dvh] py-[0.8dvh] ${
                showing ? 'bg-emerald-500/30 ring-1 ring-emerald-400/60 ring-inset' : 'bg-white/10'
              }`}
            >
              <div className="text-[2.4dvh] font-bold">
                {showing ? `● ${t('seStateOn')}` : `○ ${t('seStateOff')}`}
              </div>
              <div className="text-[1.6dvh] text-white/70">
                {t('seLineOf', { current: sel + 1, total: cues.length })}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              {cues[sel - 1] && (
                <div className="truncate text-[1.5dvh] leading-tight text-white/45">
                  {cues[sel - 1].text.replace(/\n/g, ' ')}
                </div>
              )}
              <div className="whitespace-pre-line text-[2.8dvh] font-semibold leading-tight">
                {cue.text}
              </div>
              {cues[sel + 1] && (
                <div className="truncate text-[1.5dvh] leading-tight text-white/45">
                  {cues[sel + 1].text.replace(/\n/g, ' ')}
                </div>
              )}
            </div>

            <div className="flex w-[40dvh] shrink-0 flex-col justify-center gap-[0.8dvh]">
              <KeyRow keys="Space" label={showing ? t('seKeyHide') : t('seKeyShow')} strong />
              <KeyRow keys="→" label={showing ? t('seKeyChain') : t('seKeyShow')} />
            </div>
          </div>
        )}

        {mode === 'edit' && (
          <div className="border-b border-white/10 px-[5dvh] py-[1.4dvh]">
            <div className="mb-[0.6dvh] text-[1.7dvh] text-white/60">
              {t('seEditingLine', { current: sel + 1, total: cues.length })}
            </div>
            <textarea
              ref={inputRef}
              value={draftText}
              rows={2}
              onChange={(event) => setDraftText(event.target.value)}
              onKeyDown={(event) => {
                event.stopPropagation();
                // The Enter that accepts what an input method suggests is not for the editor
                if (event.nativeEvent.isComposing) return;
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  acceptEdit(draftText);
                } else if (event.key === 'Tab' && !event.shiftKey) {
                  event.preventDefault();
                  acceptEdit(draftText, true);
                } else if (event.key === 'Escape') cancelEdit();
              }}
              className="w-full resize-none rounded-[1dvh] bg-white/10 px-[1.6dvh] py-[1dvh] text-[2.8dvh]! leading-snug! outline-2 outline-(--app-color)"
            />
          </div>
        )}

        {mode === 'bulk' && (
          <div className="border-b border-white/10 px-[5dvh] py-[1.4dvh]">
            <div className="mb-[0.6dvh] text-[1.7dvh] text-white/60">{t('seAddManyHelp')}</div>
            <textarea
              ref={inputRef}
              value={draftText}
              rows={4}
              onChange={(event) => setDraftText(event.target.value)}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Escape') setMode('idle');
                else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  bulkAccept(draftText);
                }
              }}
              className="w-full resize-none rounded-[1dvh] bg-white/10 px-[1.6dvh] py-[1dvh] text-[2.4dvh]! leading-snug! outline-2 outline-(--app-color)"
            />
          </div>
        )}

        {mode === 'timing' && (
          <div className="flex items-center gap-[4dvh] border-b border-white/10 px-[5dvh] py-[1.6dvh]">
            {(['start', 'end'] as const).map((field) => (
              <div
                key={field}
                className={`rounded-[1.2dvh] px-[2.4dvh] py-[1dvh] ${
                  timing.field === field
                    ? 'bg-white/16 ring-1 ring-white/30 ring-inset'
                    : 'bg-white/5'
                }`}
              >
                <div className="text-[1.6dvh] text-white/60">
                  {field === 'start' ? t('seStart') : t('seEnd')}
                </div>
                <div className="text-[3.2dvh] font-semibold tabular-nums">
                  {timing[field].toFixed(2)} s
                </div>
              </div>
            ))}
            <div className="text-[1.8dvh] text-white/60">
              {t('seDuration', { seconds: (timing.end - timing.start).toFixed(2) })}
            </div>
          </div>
        )}

        {mode === 'shift' && (
          <div className="border-b border-white/10 px-[5dvh] py-[1.6dvh]">
            <div className="text-[3.2dvh] font-semibold tabular-nums">
              {shift > 0 ? '+' : ''}
              {shift.toFixed(1)} s
            </div>
            <div className="text-[1.8dvh] text-white/60">{t('seShiftHelp')}</div>
          </div>
        )}

        <div className="px-[5dvh] py-[0.8dvh]">
          {cues.length === 0 && (
            <div className="py-[2dvh] text-center text-[2.2dvh] text-white/60">{t('seEmpty')}</div>
          )}
          {rows.map((row, i) => {
            const index = first + i;
            const selected = index === sel;
            const live = index === onScreen;
            const end = resolveCueEnd(cues, index);
            const problem = cueProblem(cues, index);
            return (
              <Press
                key={`${index}-${row.text}`}
                onPress={() => mode === 'idle' && select(index)}
                onDoublePress={() => mode === 'idle' && openEdit(false)}
                className={`mb-[0.3dvh] flex w-full items-center gap-[1.6dvh] rounded-[0.8dvh] px-[1.4dvh] py-[0.4dvh] ${
                  selected ? 'bg-white/16 ring-1 ring-white/30 ring-inset' : 'bg-white/5'
                } ${live ? 'border-l-[0.5dvh] border-(--app-color)' : ''}`}
              >
                <div className="w-[5dvh] shrink-0 text-right text-[1.6dvh] tabular-nums text-white/40">
                  {index + 1}
                </div>
                <div className="w-[17dvh] shrink-0 text-[1.7dvh] tabular-nums text-white/60">
                  {timeLabel(row.start)} → {timeLabel(end)}
                </div>
                <div className="min-w-0 flex-1 truncate text-[2dvh]">
                  {row.text.replace(/\n/g, ' ⏎ ') || t('seEmptyLine')}
                </div>
                {row.start === null && <Chip tone="warn">{t('seNoTime')}</Chip>}
                {problem && (
                  <Chip tone="warn">{t(problem === 'overlap' ? 'seOverlap' : 'seTooFast')}</Chip>
                )}
              </Press>
            );
          })}
        </div>
        <KeyHints hints={hints} compact />
      </div>

      {mode === 'menu' && (
        <MenuPopup
          title={t('seMenuTitle')}
          items={menuItems}
          index={menuIndex}
          onChoose={(item, index) => {
            setMenuIndex(index);
            if (item.adjust) item.adjust(1);
            else chooseMenu(item);
          }}
          onClose={() => setMode('idle')}
        />
      )}
      {mode === 'confirm' && (
        <MenuPopup
          title={t('seConfirmTitle')}
          subtitle={t('seConfirmHelp')}
          items={confirmItems}
          index={confirmIndex}
          onChoose={(item) => item.run?.()}
          onClose={() => setMode('idle')}
        />
      )}
    </div>
  );
}
