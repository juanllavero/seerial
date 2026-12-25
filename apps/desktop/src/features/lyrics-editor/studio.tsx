import {
  findSyncedTwin,
  formatClock,
  lineSyncState,
  type SyncTarget,
  slotCount,
  syncProgress,
} from '@seerial/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { effectiveFormat, isDirty } from './draft';
import LineList from './line-list';
import LyricsTimeline from './lyrics-timeline';
import Stage, { type StageMode } from './stage';
import type { DraftView, ScreenProps } from './types';
import { Chip, type KeyHint, KeyHints, KeyRow, type MenuItem, MenuPopup } from './ui';
import { useClock } from './use-clock';
import type { useDraft } from './use-draft';
import { clampIndex, type EditorKey, letterOf, useEditorKeys } from './use-editor-keys';
import { type Studio, type StudioMode, useStudio } from './use-studio';

const PAGE_LINES = 8;
const SEEK_S = 5;
/** Characters from which a line is written smaller, to be seen whole */
const LONG_TEXT = 46;

const TARGET_LABEL: Record<SyncTarget, string> = {
  syllable: 'leTargetSyllable',
  line: 'leTargetLine',
  background: 'leTargetBackground',
};

interface StudioScreenProps extends ScreenProps {
  travel: ReturnType<typeof useDraft>['travel'];
  startView: DraftView;
  onView: (view: DraftView) => void;
  /** Undo and redo are asked to the studio while it is on screen: they move its cursor too */
  onHistory: (handler: ((direction: 'undo' | 'redo') => void) | null) => void;
  /** The keys that change of tab must not interrupt what is being done */
  lockNavigation: (locked: boolean) => void;
  onSave: () => void;
  onExit: () => void;
}

/**
 * Where the lyrics are made, all in one place. Paused, the lines are browsed, corrected and cut
 * into syllables; playing, they are listened to or synced. Correcting a line halfway through the
 * sync stops the song, and accepting it goes on from the same place.
 */
export default function StudioScreen({
  draft,
  draftRef,
  update,
  travel,
  player,
  notify,
  startView,
  onView,
  onHistory,
  lockNavigation,
  onSave,
  onExit,
}: StudioScreenProps) {
  const { t } = useTranslation();
  const studio = useStudio({ draftRef, update, travel, player, notify, startView, onView });
  const { view, mode, setMode } = studio;
  const [menuIndex, setMenuIndex] = useState(0);
  const { lines } = draft.doc;
  const line = lines[view.line];
  const progress = useMemo(() => syncProgress(draft.doc, view.target), [draft.doc, view.target]);
  const twin = useMemo(
    () =>
      view.target === 'syllable' && line && lineSyncState(line, 'syllable') !== 'done'
        ? findSyncedTwin(draft.doc, view.line)
        : -1,
    [draft.doc, line, view.line, view.target],
  );

  useEffect(() => {
    lockNavigation(mode !== 'idle');
    return () => lockNavigation(false);
  }, [lockNavigation, mode]);

  useEffect(() => {
    onHistory(studio.history);
    return () => onHistory(null);
  }, [onHistory, studio.history]);

  const menuItems = buildMenu({ t, studio, player, draft, update, onSave, onExit, notify });
  const chooseMenu = (item: MenuItem) => {
    if (!item.run) return;
    setMode('idle');
    item.run();
  };

  // ── Keys

  const syncKey = (key: EditorKey, event: KeyboardEvent) => {
    const letter = key === 'letter' ? letterOf(event) : '';
    if (key === 'plus' || key === 'minus') player.changeSpeed(key === 'plus' ? 1 : -1);
    else if (key === 'pageup' || key === 'pagedown') {
      studio.jumpBy(key === 'pagedown' ? SEEK_S : -SEEK_S);
    } else if (event.repeat) return;
    else if (key === 'space' || key === 'enter') studio.tap();
    else if (key === 'right' || letter === 'g') studio.tapStop();
    else if (key === 'left' || key === 'delete' || letter === 'z') studio.history('undo');
    else if (key === 'up' || letter === 'r') studio.restartLine();
    else if (key === 'down' || key === 'back' || letter === 'p') studio.stopSync();
    else if (letter === 'e') studio.openEdit();
    else if (letter === 'n') studio.addLine();
    else if (letter === 't') studio.applyTwin();
  };

  const menuKey = (key: EditorKey) => {
    const item = menuItems[menuIndex];
    if (key === 'up' || key === 'down') {
      setMenuIndex(clampIndex(menuIndex + (key === 'down' ? 1 : -1), menuItems.length));
    } else if (key === 'enter' || key === 'space') chooseMenu(item);
    else if (key === 'left' || key === 'minus') item.adjust?.(-1);
    else if (key === 'right' || key === 'plus') item.adjust?.(1);
    else if (key === 'back') setMode('idle');
  };

  const shiftKey = (key: EditorKey) => {
    if (key === 'left' || key === 'right') studio.changeShift(key === 'right' ? 0.1 : -0.1);
    else if (key === 'plus' || key === 'minus') studio.changeShift(key === 'plus' ? 1 : -1);
    else if (key === 'space') studio.toggleListen();
    else if (key === 'enter') setMode('idle');
    else if (key === 'back') studio.cancelShift();
  };

  const letterActions: Record<string, (event: KeyboardEvent) => void> = {
    s: (event) => studio.startSync(view, event.shiftKey),
    e: () => studio.openEdit(),
    n: (event) => studio.addLine(event.shiftKey),
    g: studio.goToPending,
    l: () => studio.cycleTarget(),
    p: studio.openPronunciation,
    t: studio.applyTwin,
    c: studio.cut,
    j: studio.join,
    v: studio.toggleVoice,
    x: studio.clearTimes,
    b: studio.toggleLoop,
    d: studio.openShift,
    m: () => {
      setMenuIndex(0);
      setMode('menu');
    },
  };

  const idleKey = (key: EditorKey, event: KeyboardEvent) => {
    const seek = (event.shiftKey || player.isPlaying) && (key === 'left' || key === 'right');
    if (seek) studio.jumpBy(key === 'right' ? SEEK_S : -SEEK_S);
    else if (key === 'up' || key === 'down') {
      studio.selectSlot(view.line + (key === 'down' ? 1 : -1));
    } else if (key === 'pageup' || key === 'pagedown') {
      studio.selectSlot(view.line + (key === 'pagedown' ? PAGE_LINES : -PAGE_LINES));
    } else if (key === 'home') studio.selectSlot(0);
    else if (key === 'end') studio.selectSlot(lines.length - 1);
    else if (key === 'left' || key === 'right') studio.stepPiece(key === 'right' ? 1 : -1);
    else if (key === 'plus' || key === 'minus') {
      const direction = key === 'plus' ? 1 : -1;
      if (player.isPlaying) player.changeSpeed(direction);
      else studio.nudge(direction);
    } else if (key === 'comma' || key === 'period') studio.nudgeWhole(key === 'period' ? 1 : -1);
    else if (event.repeat) return;
    else if (key === 'space') studio.toggleListen();
    else if (key === 'enter') {
      if (line) studio.openEdit();
      else studio.addLine();
    } else if (key === 'delete') studio.deleteLine();
    else if (key === 'back') {
      if (player.isPlaying) studio.pause();
      else onExit();
    } else if (key === 'letter') letterActions[letterOf(event)]?.(event);
  };

  const writing = mode === 'edit' || mode === 'pron' || mode === 'bulk';
  useEditorKeys((key, event) => {
    if (mode === 'sync') syncKey(key, event);
    else if (mode === 'menu') menuKey(key);
    else if (mode === 'shift') shiftKey(key);
    else idleKey(key, event);
    return true;
  }, !writing);

  // ── What is drawn

  const stageMode: StageMode = mode === 'sync' ? 'sync' : player.isPlaying ? 'listen' : 'still';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <StatusBar
        mode={mode}
        target={view.target}
        progress={progress}
        player={player}
        loop={studio.loop}
        overwriting={studio.overwriting}
        onTarget={() => mode === 'idle' && studio.cycleTarget()}
      />
      <div className="flex min-h-0 flex-1">
        <LineList
          lines={lines}
          target={view.target}
          selected={view.line}
          dimmed={mode === 'sync'}
          onSelect={(index) => mode === 'idle' && studio.selectSlot(index)}
          onEdit={(index) => mode === 'idle' && studio.openEdit(index)}
        />
        {mode === 'bulk' ? (
          <BulkEditor studio={studio} />
        ) : line ? (
          <Stage
            lines={lines}
            slot={view}
            target={view.target}
            mode={stageMode}
            silence={view.silence}
            now={player.now}
            editor={
              mode === 'edit' || mode === 'pron' ? (
                <LineEditor
                  key={`${mode}-${line.id}`}
                  studio={studio}
                  pronunciation={mode === 'pron'}
                />
              ) : null
            }
            onLine={(index) => mode === 'idle' && studio.selectSlot(index)}
            onPiece={(piece) => mode === 'idle' && studio.selectSlot(view.line, piece)}
          />
        ) : (
          <div className="flex flex-1 items-center justify-center text-[2.4dvh] text-white/60">
            {t('leEmptyStudio')}
          </div>
        )}
      </div>
      <div className="shrink-0 bg-black/30 pt-[1.2dvh]">
        <LyricsTimeline
          lines={lines}
          target={view.target}
          slot={view}
          now={player.now}
          onSeek={studio.seekTo}
        />
        {mode === 'sync' && line && (
          <TapPanel
            target={view.target}
            atEnd={view.target !== 'line' && view.piece === slotCount(line, view.target) - 1}
            twin={view.piece === 0 ? twin : -1}
          />
        )}
        {mode === 'shift' && (
          <div className="flex items-baseline gap-[2dvh] px-[3dvh] pt-[1.2dvh]">
            <div className="text-[3dvh] font-semibold tabular-nums">
              {studio.shift > 0 ? '+' : ''}
              {studio.shift.toFixed(1)} s
            </div>
            <div className="text-[1.8dvh] text-white/60">{t('leShiftHelp')}</div>
          </div>
        )}
        <div className="h-[1.2dvh]" />
        <KeyHints
          compact
          hints={hintsFor(mode, t, {
            playing: player.isPlaying,
            twin: twin >= 0,
            returns: studio.returnsTo === 'sync',
            splits: studio.splits,
          })}
        />
      </div>
      {mode === 'menu' && (
        <MenuPopup
          title={t('leMenuTitle')}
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
    </div>
  );
}

type Translate = ReturnType<typeof useTranslation>['t'];

function buildMenu({
  t,
  studio,
  player,
  draft,
  update,
  notify,
  onSave,
  onExit,
}: {
  t: Translate;
  studio: Studio;
  onSave: () => void;
  onExit: () => void;
} & Pick<ScreenProps, 'player' | 'draft' | 'update' | 'notify'>): MenuItem[] {
  const items: MenuItem[] = [
    {
      id: 'save',
      label: t('leSave'),
      detail: isDirty(draft) ? t('leSaveDetailDirty') : t('leSaveDetailClean'),
      shortcut: 'Ctrl+S',
      run: onSave,
    },
    {
      id: 'target',
      label: t('leTarget', { target: t(TARGET_LABEL[studio.view.target]) }),
      detail: t('leTargetDetail'),
      adjust: studio.cycleTarget,
    },
    {
      id: 'speed',
      label: t('leSyncSpeed', { speed: formatSpeed(player.speed) }),
      detail: t('leSyncSpeedDetail'),
      adjust: player.changeSpeed,
    },
    {
      id: 'latency',
      label: t('leLatency', { ms: studio.latency }),
      detail: t('leLatencyDetail'),
      adjust: (direction) => studio.changeLatency(direction * 10),
    },
    {
      id: 'overwrite',
      label: t('leOverwrite'),
      detail: t('leOverwriteDetail'),
      shortcut: '⇧ S',
      run: () => studio.startSync(studio.view, true),
    },
    {
      id: 'loop',
      label: studio.loop ? t('leLoopOff') : t('leLoopOn'),
      detail: t('leLoopDetail'),
      shortcut: 'B',
      run: studio.toggleLoop,
    },
    {
      id: 'twin',
      label: t('leTwin'),
      detail: t('leTwinDetail'),
      shortcut: 'T',
      run: studio.applyTwin,
    },
    { id: 'cut', label: t('leCut'), detail: t('leCutDetail'), shortcut: 'C', run: studio.cut },
    { id: 'join', label: t('leJoin'), shortcut: 'J', run: studio.join },
    { id: 'voice', label: t('leVoiceChange'), shortcut: 'V', run: studio.toggleVoice },
    {
      id: 'pron',
      label: t('leLinePronunciation'),
      detail: t('leLinePronunciationDetail'),
      shortcut: 'P',
      run: studio.openPronunciation,
    },
    { id: 'clear', label: t('leClearTimes'), shortcut: 'X', run: studio.clearTimes },
    {
      id: 'shift',
      label: t('leShift'),
      detail: t('leShiftDetail'),
      shortcut: 'D',
      run: studio.openShift,
    },
    { id: 'bulk', label: t('leAddMany'), detail: t('leAddManyDetail'), run: studio.openBulk },
  ];
  if (effectiveFormat(draft) === 'lrc') {
    items.push({
      id: 'ttml',
      label: t('leConvertTtml'),
      detail: t('leConvertTtmlDetail'),
      run: () => {
        update((d) => ({ ...d, format: 'ttml' }));
        notify(t('leConverted'));
      },
    });
  }
  items.push({ id: 'exit', label: t('leExit'), shortcut: 'Esc', run: onExit });
  return items;
}

const formatSpeed = (speed: number) =>
  `${speed.toLocaleString(undefined, { maximumFractionDigits: 2 })}×`;

function hintsFor(
  mode: StudioMode,
  t: Translate,
  state: { playing: boolean; twin: boolean; returns: boolean; splits: boolean },
): KeyHint[] {
  const hint = (keys: string, label: string): KeyHint => ({ keys, label: t(label) });
  const accept = state.returns ? 'leKeyAcceptSync' : 'leKeyAccept';
  switch (mode) {
    case 'sync':
      return [
        hint('←', 'leKeyUndo'),
        hint('↑', 'leKeyRestartLine'),
        hint('E', 'leKeyFixLine'),
        hint('N', 'leKeyAddLine'),
        hint('P', 'leKeyPause'),
        hint('+ −', 'leKeySpeed'),
        hint('Ctrl+S', 'leKeySave'),
      ];
    case 'edit':
      return [
        hint('Enter', accept),
        hint('Tab', 'leKeyNextLine'),
        ...(state.splits ? [hint('/', 'leKeySplit')] : []),
        hint('( )', 'leKeyChorus'),
        hint('Esc', 'leKeyCancel'),
      ];
    case 'pron':
      return [hint('Enter', accept), hint('/', 'leKeySplit'), hint('Esc', 'leKeyCancel')];
    case 'bulk':
      return [hint('Ctrl+Enter', 'leKeyAddLines'), hint('Esc', 'leKeyCancel')];
    case 'menu':
      return [
        hint('↑ ↓', 'leKeyMove'),
        hint('Enter', 'leKeySelect'),
        hint('← →', 'leKeyAdjust'),
        hint('Esc', 'leKeyClose'),
      ];
    case 'shift':
      return [
        hint('← →', 'leKeyTenth'),
        hint('+ −', 'leKeySecond'),
        hint('Space', 'leKeyListen'),
        hint('Enter', 'leKeyAccept'),
        hint('Esc', 'leKeyCancel'),
      ];
    default:
      if (state.playing) {
        return [
          hint('Space', 'leKeyPause'),
          hint('S', 'leKeySync'),
          hint('Enter', 'leKeyFixLine'),
          hint('↑ ↓', 'leKeyLine'),
          hint('← →', 'leKeySeek'),
          hint('+ −', 'leKeySpeed'),
          hint('M', 'leKeyMenu'),
        ];
      }
      return [
        hint('S', 'leKeySync'),
        hint('Space', 'leKeyListen'),
        hint('Enter', 'leKeyEditLine'),
        hint('← →', 'leKeyPiece'),
        hint('+ −', 'leKeyNudge'),
        hint(', .', 'leKeyNudgeLine'),
        hint('N', 'leKeyAddLine'),
        hint(t('leDelKey'), 'leKeyDeleteLine'),
        ...(state.twin ? [hint('T', 'leKeyTwin')] : []),
        hint('G', 'leKeyPending'),
        hint('L', 'leKeyTarget'),
        hint('Ctrl+Z', 'leKeyUndo'),
        hint('M', 'leKeyMenu'),
      ];
  }
}

/** What is being done and how much is left */
function StatusBar({
  mode,
  target,
  progress,
  player,
  loop,
  overwriting,
  onTarget,
}: {
  mode: StudioMode;
  target: SyncTarget;
  progress: { done: number; total: number };
  loop: boolean;
  overwriting: boolean;
  onTarget: () => void;
} & Pick<ScreenProps, 'player'>) {
  const { t } = useTranslation();
  const time = useClock(player.now, 100);
  const state = player.isReady
    ? mode === 'sync'
      ? { label: `● ${t('leStateSync')}`, tone: 'bg-red-500 text-white' }
      : player.isPlaying
        ? { label: `▶ ${t('leStateListen')}`, tone: 'bg-(--app-color) text-black' }
        : { label: t('leStatePaused'), tone: 'bg-white/12 text-white/80' }
    : { label: t('leSongLoading'), tone: 'bg-amber-300 text-black' };

  return (
    <div className="flex shrink-0 items-center gap-[1.6dvh] border-b border-white/10 px-[3dvh] py-[1dvh] text-[1.7dvh]">
      <div className={`rounded-full px-[1.6dvh] py-[0.4dvh] font-semibold ${state.tone}`}>
        {state.label}
      </div>
      <button
        type="button"
        tabIndex={-1}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onTarget}
        className="flex cursor-pointer items-center gap-[0.8dvh]"
      >
        <Chip>{t(TARGET_LABEL[target])}</Chip>
      </button>
      {loop && <Chip tone="accent">↻ {t('leLoopChip')}</Chip>}
      {mode === 'sync' && overwriting && <Chip tone="warn">{t('leOverwriteChip')}</Chip>}
      <div className="flex min-w-0 flex-1 items-center gap-[1.2dvh]">
        <div className="h-[0.6dvh] flex-1 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
            style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
          />
        </div>
        <div className="shrink-0 tabular-nums text-white/60">
          {t('leProgress', { done: progress.done, total: progress.total })}
        </div>
      </div>
      <div className="shrink-0 tabular-nums text-white/60">{formatSpeed(player.speed)}</div>
      <div className="w-[17dvh] shrink-0 text-right font-medium tabular-nums">
        {formatClock(time)}
        {player.duration > 0 && (
          <div className="inline text-white/45"> / {formatClock(player.duration)}</div>
        )}
      </div>
    </div>
  );
}

/** What each key marks right now: it changes at the end of a line */
function TapPanel({ target, atEnd, twin }: { target: SyncTarget; atEnd: boolean; twin: number }) {
  const { t } = useTranslation();
  const tapLabel = target === 'line' ? 'leTapLine' : atEnd ? 'leTapLineEnd' : 'leTapSyllable';
  return (
    <div className="flex items-center justify-center gap-[5dvh] px-[3dvh] pt-[1.4dvh]">
      <KeyRow keys="Space" label={t(tapLabel)} strong />
      {target !== 'line' && <KeyRow keys="→" label={t(atEnd ? 'leTapChain' : 'leTapSilence')} />}
      {twin >= 0 && <KeyRow keys="T" label={t('leTapTwin', { line: twin + 1 })} />}
    </div>
  );
}

/** The text of the line, written where the line is, and below how it will be cut */
function LineEditor({ studio, pronunciation }: { studio: Studio; pronunciation: boolean }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const input = ref.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
  }, []);
  const accept = (keepWriting: boolean) => {
    if (pronunciation) studio.acceptPronunciation(studio.text);
    else studio.acceptText(studio.text, keepWriting);
  };
  const words = studio.text.trim().split(/\s+/).filter(Boolean);
  let count = 0;

  return (
    <div className="mx-auto w-full max-w-[110dvh]">
      <div className="mb-[0.8dvh] text-center text-[1.7dvh] text-white/60">
        {t(pronunciation ? 'lePiecesHelp' : studio.splits ? 'leEditHelp' : 'leEditLineHelp')}
      </div>
      <input
        ref={ref}
        value={studio.text}
        onChange={(event) => studio.setText(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          // The Enter that accepts what an input method suggests is not for the editor
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') accept(false);
          else if (event.key === 'Tab') {
            event.preventDefault();
            if (!event.shiftKey && !pronunciation) accept(true);
          } else if (event.key === 'Escape') studio.cancelText();
        }}
        className={`w-full rounded-[1.2dvh] bg-white/10 px-[2dvh] py-[1.2dvh] text-center font-semibold! outline-2 outline-(--app-color) ${studio.text.length > LONG_TEXT ? 'text-[2.4dvh]!' : 'text-[3.6dvh]!'}`}
      />
      {(studio.splits || pronunciation) && (
        <div className="mt-[1.4dvh] flex flex-wrap justify-center gap-x-[1.4dvh] gap-y-[0.6dvh]">
          {words.map((word, w) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the position is what identifies a word
            <div key={w} className="flex gap-[0.3dvh]">
              {word
                .split('/')
                .filter(Boolean)
                .map((piece) => (
                  <div
                    key={count++}
                    className="rounded-[0.6dvh] bg-(--app-color)/35 px-[0.9dvh] py-[0.2dvh] text-[2.2dvh]"
                  >
                    {piece}
                  </div>
                ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BulkEditor({ studio }: { studio: Studio }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[1.2dvh] p-[3dvh]">
      <div className="text-[1.9dvh] text-white/65">{t('leAddManyHelp')}</div>
      <textarea
        ref={ref}
        value={studio.text}
        onChange={(event) => studio.setText(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') studio.cancelText();
          else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            studio.acceptBulk(studio.text);
          }
        }}
        className="min-h-0 flex-1 resize-none rounded-[1.4dvh] bg-white/10 p-[2dvh] text-[2.2dvh]! leading-snug! outline-2 outline-(--app-color)"
      />
    </div>
  );
}
