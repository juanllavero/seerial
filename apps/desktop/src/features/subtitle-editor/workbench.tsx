import {
  countUnsyncedCues,
  cueAt,
  type EditCue,
  estimateCueDuration,
  formatSrtClock,
  resolveCueEnd,
  shiftEditCues,
} from '@seerial/domain';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip, type KeyHint, KeyHints } from '@/features/lyrics-editor/ui';
import { type EditorKey, useEditorKeys } from '@/features/lyrics-editor/use-editor-keys';
import {
  loadLatencyMs,
  MAX_LATENCY_MS,
  type SubtitleVideo,
  saveLatencyMs,
} from './use-subtitle-video';

type Mode = 'idle' | 'sync' | 'edit' | 'menu' | 'timing' | 'shift' | 'bulk';

interface Snapshot {
  cues: EditCue[];
  sel: number;
  showing: boolean;
}

const UNDO_LIMIT = 200;
const LEAD_IN_S = 2.5;
const REWIND_S = 1.5;
const MIN_STEP_S = 0.05;
const MIN_DURATION_S = 0.3;
const ROWS_BEFORE = 3;
const ROWS_AFTER = 4;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

interface WorkbenchProps {
  title: string;
  /** The language of the file: `es` */
  suffix: string;
  initialCues: EditCue[];
  video: SubtitleVideo;
  isDirty: (cues: EditCue[]) => boolean;
  onSave: (cues: EditCue[]) => Promise<boolean>;
  onChangeFile: () => void;
  onExit: () => void;
  notify: (message: string) => void;
}

type MenuItem = {
  id: string;
  label: string;
  detail?: string;
  /** +/- change what the row says */
  adjust?: (direction: 1 | -1) => void;
  run?: () => void;
};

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
  const baseRef = useRef<EditCue[]>(initialCues);
  const isNewRef = useRef(false);
  const exitArmedRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // The clock and the subtitle on screen follow the video
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((n) => n + 1), 100);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => void video.pause(), [video.pause]);

  const dirty = isDirty(cues);
  const unsynced = countUnsyncedCues(cues);
  const cue: EditCue | undefined = cues[sel];

  // ── Changes, with a way back

  const commit = useCallback(
    (next: EditCue[], nextSel = sel, nextShowing = showing) => {
      undoRef.current.push({ cues, sel, showing });
      if (undoRef.current.length > UNDO_LIMIT) undoRef.current.shift();
      setCues(next);
      setSel(nextSel);
      setShowing(nextShowing);
      exitArmedRef.current = false;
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
    restore(snapshot);
    if (mode === 'sync') {
      const at = snapshot.cues[snapshot.sel]?.start ?? video.now();
      void video.play(at - REWIND_S);
    } else {
      const start = snapshot.cues[snapshot.sel]?.start;
      if (start != null) void video.seek(start + 0.05);
    }
  }, [mode, notify, restore, t, video]);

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

  const tap = useCallback(
    (chain: boolean) => {
      if (!cue) return;
      const time = tapTime();

      if (!showing) {
        commit(startCue(sel, time), sel, true);
        return;
      }

      const next = cues.slice();
      const start = next[sel].start ?? time;
      next[sel] = {
        ...next[sel],
        end: round3(Math.max(time - (chain ? 0.04 : 0), start + MIN_DURATION_S)),
      };
      const last = sel + 1 >= cues.length;
      if (chain && !last) {
        commit(startCue(sel + 1, time, next), sel + 1, true);
      } else {
        commit(next, last ? sel : sel + 1, false);
        if (last) finishSync();
      }
    },
    [commit, cue, cues, finishSync, sel, showing, startCue, tapTime],
  );

  const resume = useCallback(() => {
    if (!cue || video.status !== 'ready') return;
    setMode('sync');
    setShowing(false);
    const from = (cue.start ?? video.now()) - LEAD_IN_S;
    void video.play(Math.max(0, from));
  }, [cue, video]);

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

  const acceptEdit = (text: string) => {
    const clean = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join('\n');
    isNewRef.current = false;
    setMode('idle');
    if (!clean) {
      const next = cues.filter((_, i) => i !== sel);
      commit(next, Math.max(0, Math.min(sel, next.length - 1)), false);
      return;
    }
    if (clean === cue?.text) return;
    const next = cues.slice();
    next[sel] = { ...next[sel], text: clean };
    commit(next);
  };

  const cancelEdit = () => {
    setMode('idle');
    // A line that was just added and never written goes away as if it had not been added
    if (isNewRef.current) {
      const snapshot = undoRef.current.pop();
      if (snapshot) restore(snapshot);
    }
    isNewRef.current = false;
  };

  const addBelow = () => {
    const next = cues.slice();
    next.splice(sel + 1, 0, { text: '', start: null, end: null });
    commit(next, cues.length === 0 ? 0 : sel + 1, false);
    openEdit(true);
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

  const requestExit = useCallback(() => {
    if (dirty && !exitArmedRef.current) {
      exitArmedRef.current = true;
      notify(t('seUnsavedChanges'));
      return;
    }
    onExit();
  }, [dirty, notify, onExit, t]);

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
      run: () => void save(),
    },
    { id: 'timing', label: t('seAdjustLine'), detail: t('seAdjustLineDetail'), run: openTiming },
    { id: 'shift', label: t('seShiftAll'), detail: t('seShiftAllDetail'), run: openShift },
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
    { id: 'file', label: t('seChangeFile'), run: onChangeFile },
    { id: 'exit', label: t('seExit'), run: requestExit },
  ];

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
          if (!event.repeat) tap(false);
          return true;
        case 'right':
          if (!event.repeat) tap(true);
          return true;
        case 'left':
          undo();
          return true;
        case 'up':
          restartLine();
          return true;
        case 'down':
        case 'back':
          pauseSync();
          return true;
        case 'plus':
        case 'minus':
          video.changeSpeed(key === 'plus' ? 1 : -1);
          return true;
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
        if (item?.run) {
          if (item.id !== 'save') setMode('idle');
          item.run();
        }
      } else if (key === 'plus' || key === 'minus' || key === 'left' || key === 'right') {
        const direction = key === 'plus' || key === 'right' ? 1 : -1;
        item?.adjust?.(direction);
      } else if (key === 'back') setMode('idle');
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

    // Paused
    switch (key) {
      case 'up':
      case 'down':
        select(sel + (key === 'down' ? 1 : -1));
        return true;
      case 'enter':
        if (cue) openEdit(false);
        else addBelow();
        return true;
      case 'right':
        resume();
        return true;
      case 'left':
        undo();
        return true;
      case 'plus':
        addBelow();
        return true;
      case 'minus':
        deleteSelected();
        return true;
      case 'back':
        setMenuIndex(0);
        setMode('menu');
        return true;
      default:
        return false;
    }
  };

  useEditorKeys(handleKey, mode !== 'edit' && mode !== 'bulk');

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
          { keys: 'Enter', label: showing ? t('seKeyHide') : t('seKeyShow') },
          { keys: '→', label: showing ? t('seKeyChain') : t('seKeyShow') },
          { keys: '←', label: t('seKeyUndo') },
          { keys: '↑', label: t('seKeyRestart') },
          { keys: '↓ / Esc', label: t('seKeyPause') },
          { keys: '+ −', label: t('seKeySpeed') },
        ];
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
          { keys: 'Enter', label: t('seKeyAccept') },
          { keys: '⇧ Enter', label: t('seKeyNewLine') },
          { keys: 'Esc', label: t('seKeyCancel') },
        ];
      case 'bulk':
        return [{ keys: 'Esc', label: t('seKeyAddLines') }];
      default:
        return [
          { keys: '↑ ↓', label: t('seKeyMove') },
          { keys: 'Enter', label: t('seKeyEdit') },
          { keys: '→', label: t('seKeyPlaySync') },
          { keys: '←', label: t('seKeyUndo') },
          { keys: '+', label: t('seKeyAdd') },
          { keys: '−', label: t('seKeyDelete') },
          { keys: 'Esc', label: t('seKeyMenu') },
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
      <div className="bg-linear-to-b from-black/80 to-transparent px-[5dvh] pt-[3dvh] pb-[5dvh]">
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
        {mode === 'sync' && cue && (
          <div className="border-b border-white/10 px-[5dvh] py-[1.4dvh]">
            <div className="text-[1.7dvh] text-white/60">
              {showing ? t('seSyncShowing') : t('seSyncWaiting')} ·{' '}
              {t('seLineOf', { current: sel + 1, total: cues.length })}
            </div>
            <div className="whitespace-pre-line text-[3.2dvh] font-semibold">{cue.text}</div>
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
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  acceptEdit(draftText);
                } else if (event.key === 'Escape') cancelEdit();
              }}
              className="w-full resize-none rounded-[1dvh] bg-white/10 px-[1.6dvh] py-[1dvh] text-[2.8dvh] leading-snug outline-2 outline-(--app-color)"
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
                if (event.key === 'Escape') {
                  if (draftText.trim()) bulkAccept(draftText);
                  else setMode('idle');
                }
              }}
              className="w-full resize-none rounded-[1dvh] bg-white/10 px-[1.6dvh] py-[1dvh] text-[2.4dvh] leading-snug outline-2 outline-(--app-color)"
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

        {mode === 'menu' && (
          <div className="grid grid-cols-2 gap-x-[2dvh] border-b border-white/10 px-[5dvh] py-[1.4dvh]">
            {menuItems.map((item, i) => (
              <div
                key={item.id}
                className={`mb-[0.5dvh] rounded-[1.2dvh] px-[2dvh] py-[1dvh] ${
                  i === menuIndex ? 'bg-white/16 ring-1 ring-white/30 ring-inset' : 'bg-white/5'
                }`}
              >
                <div className="text-[2.1dvh] font-medium">{item.label}</div>
                {item.detail && <div className="text-[1.5dvh] text-white/55">{item.detail}</div>}
              </div>
            ))}
          </div>
        )}

        <div className="px-[5dvh] py-[1.2dvh]">
          {cues.length === 0 && (
            <div className="py-[2dvh] text-center text-[2.2dvh] text-white/60">{t('seEmpty')}</div>
          )}
          {rows.map((row, i) => {
            const index = first + i;
            const selected = index === sel;
            const live = index === onScreen;
            const end = resolveCueEnd(cues, index);
            return (
              <div
                key={`${index}-${row.text}`}
                className={`mb-[0.4dvh] flex items-center gap-[2dvh] rounded-[1dvh] px-[1.6dvh] py-[0.8dvh] ${
                  selected ? 'bg-white/16 ring-1 ring-white/30 ring-inset' : 'bg-white/5'
                } ${live ? 'border-l-[0.5dvh] border-(--app-color)' : ''}`}
              >
                <div className="w-[5dvh] shrink-0 text-right text-[1.6dvh] tabular-nums text-white/40">
                  {index + 1}
                </div>
                <div className="w-[17dvh] shrink-0 text-[1.7dvh] tabular-nums text-white/60">
                  {timeLabel(row.start)} → {timeLabel(end)}
                </div>
                <div className="min-w-0 flex-1 truncate text-[2.2dvh]">
                  {row.text.replace(/\n/g, ' ⏎ ') || t('seEmptyLine')}
                </div>
                {row.start === null && <Chip tone="warn">{t('seNoTime')}</Chip>}
              </div>
            );
          })}
        </div>
        <KeyHints hints={hints} />
      </div>
    </div>
  );
}
