import {
  type DocLine,
  type DocSyllable,
  formatClock,
  isSyllableLine,
  type LyricsDoc,
  lineText,
  round3,
  toSyllableLine,
} from '@seerial/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenProps, SyncLevel } from './types';
import { EditorShell } from './ui';
import { clampIndex, letterOf, useEditorKeys } from './use-editor-keys';
import { loadLatencyMs } from './use-sync-player';

interface Slot {
  /** Index in `doc.lines` */
  line: number;
  /** Syllable index; with `end` it is the one past the last */
  syllable: number;
  /** The moment the line (or its background voices) stops */
  end: boolean;
}

type Phase = 'ready' | 'running' | 'done';

const MIN_STEP_S = 0.02;
const PROVISIONAL_END_S = 0.3;
const LEAD_IN_S = 3;
const REWIND_S = 1.2;

// ─── Slots: what each tap marks ─────────────────────────────────────────────────────────────────

/** The pieces a level times: the syllables of the line, or its background voices */
function listOf(line: DocLine, level: SyncLevel): DocSyllable[] {
  return level === 'background' ? line.background : line.syllables;
}

function buildSlots(doc: LyricsDoc, level: SyncLevel): Slot[] {
  const slots: Slot[] = [];
  doc.lines.forEach((line, index) => {
    if (level === 'line') {
      if (lineText(line).trim()) slots.push({ line: index, syllable: 0, end: false });
      return;
    }
    const list = listOf(line, level);
    if (list.length === 0) return;
    list.forEach((_, s) => {
      slots.push({ line: index, syllable: s, end: false });
    });
    slots.push({ line: index, syllable: list.length, end: true });
  });
  return slots;
}

function slotTime(doc: LyricsDoc, slot: Slot, level: SyncLevel): number | null {
  const line = doc.lines[slot.line];
  if (!line) return null;
  if (level === 'line') return line.start;
  const list = listOf(line, level);
  return slot.end ? (list.at(-1)?.end ?? null) : (list[slot.syllable]?.start ?? null);
}

/** The line with the pieces of the level replaced, and its own start and end kept in step */
function withList(line: DocLine, level: SyncLevel, list: DocSyllable[]): DocLine {
  if (level === 'background') return { ...line, background: list };
  const starts = list.map((s) => s.start).filter((v): v is number => v !== null);
  const ends = list.map((s) => s.end).filter((v): v is number => v !== null);
  return {
    ...line,
    syllables: list,
    start: starts.length ? Math.min(...starts) : null,
    end: ends.length ? Math.max(...ends) : null,
  };
}

/** Puts a time on a slot and keeps the rest of the line consistent. */
function applyMark(
  doc: LyricsDoc,
  slot: Slot,
  time: number,
  level: SyncLevel,
  keepPreviousEnd = false,
): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[slot.line];
  if (!old) return doc;

  if (level === 'line') {
    const delta = old.start === null ? 0 : time - old.start;
    let line: DocLine = { ...old, start: round3(time), end: null };
    if (isSyllableLine(old) && old.start !== null) {
      // The line moves as a whole: its syllables keep their place inside it
      const shift = (s: DocSyllable) => ({
        ...s,
        start: s.start === null ? null : round3(s.start + delta),
        end: s.end === null ? null : round3(s.end + delta),
      });
      line = {
        ...line,
        syllables: old.syllables.map(shift),
        background: old.background.map(shift),
        end: old.end === null ? null : round3(old.end + delta),
      };
    }
    lines[slot.line] = line;
    return { ...doc, lines };
  }

  const list = listOf(old, level).map((s) => ({ ...s }));
  if (slot.end) {
    const last = list.at(-1);
    if (last) last.end = round3(time);
  } else {
    list[slot.syllable].start = round3(time);
    list[slot.syllable].end = round3(time + PROVISIONAL_END_S);
    // A silence marked after the word before keeps the end it was given
    if (slot.syllable > 0 && !keepPreviousEnd) list[slot.syllable - 1].end = round3(time);
  }
  lines[slot.line] = withList(old, level, list);
  return { ...doc, lines };
}

/** Ends the piece before the one waiting for its tap: there is a silence after that word. */
function applyGap(doc: LyricsDoc, slot: Slot, time: number | null, level: SyncLevel): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[slot.line];
  if (!old || slot.syllable < 1 || level === 'line') return doc;
  const list = listOf(old, level).map((s) => ({ ...s }));
  const previous = list[slot.syllable - 1];
  if (previous.start === null) return doc;
  // `null` takes the silence away: the word goes on until the next one starts
  previous.end = round3(
    time === null
      ? previous.start + PROVISIONAL_END_S
      : Math.max(time, previous.start + MIN_STEP_S),
  );
  lines[slot.line] = withList(old, level, list);
  return { ...doc, lines };
}

function clearMark(doc: LyricsDoc, slot: Slot, level: SyncLevel): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[slot.line];
  if (!old) return doc;

  if (level === 'line') {
    lines[slot.line] = { ...old, start: null, end: null };
    return { ...doc, lines };
  }

  const list = listOf(old, level).map((s) => ({ ...s }));
  if (slot.end) {
    const last = list.at(-1);
    if (last?.start != null) last.end = round3(last.start + PROVISIONAL_END_S);
  } else {
    list[slot.syllable].start = null;
    list[slot.syllable].end = null;
  }
  lines[slot.line] = withList(old, level, list);
  return { ...doc, lines };
}

function clearLine(doc: LyricsDoc, lineIndex: number, level: SyncLevel): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[lineIndex];
  if (!old) return doc;
  if (level === 'line') {
    lines[lineIndex] = { ...old, start: null, end: null };
  } else {
    lines[lineIndex] = withList(
      old,
      level,
      listOf(old, level).map((s) => ({ ...s, start: null, end: null })),
    );
  }
  return { ...doc, lines };
}

// ─── Drawing a line ─────────────────────────────────────────────────────────────────────────────

/** The syllables of a line, with the transliteration over each symbol when there is one */
function SyllablesView({
  list,
  big,
  doneUntil,
  waiting,
  showEnd,
}: {
  list: DocSyllable[];
  big: boolean;
  /** Pieces before this one are already marked */
  doneUntil: number;
  waiting: number;
  showEnd: boolean;
}) {
  const withPron = list.some((s) => s.pron?.trim());
  return (
    <div className="flex flex-wrap items-end justify-center gap-y-[1.2dvh]">
      {list.map((s, i) => {
        const done = i < doneUntil;
        const isWaiting = i === waiting;
        const tone = done
          ? 'text-(--app-color)'
          : isWaiting
            ? 'rounded-[0.8dvh] bg-white text-black'
            : '';
        const endsWord = /\s$/.test(s.text);
        const symbol = s.text.trim() || '·';
        return (
          <div
            key={`${i}-${s.text}`}
            className={`flex flex-col items-center px-[0.3dvh] transition-colors ${tone} ${endsWord ? 'mr-[2.2dvh]' : ''}`}
          >
            {withPron ? (
              <>
                <div className={big ? 'text-[5dvh] font-semibold' : 'text-[2.8dvh]'}>
                  {s.pron?.trim() || '\u00a0'}
                </div>
                <div className={big ? 'text-[2.6dvh] opacity-70' : 'text-[1.6dvh] opacity-60'}>
                  {symbol}
                </div>
              </>
            ) : (
              <div className={big ? 'text-[5.4dvh] font-semibold' : 'text-[3dvh]'}>{symbol}</div>
            )}
          </div>
        );
      })}
      {showEnd && (
        <div className="mx-[0.6dvh] rounded-[0.8dvh] bg-white px-[1.2dvh] text-[5dvh] text-black">
          ▮
        </div>
      )}
    </div>
  );
}

export default function SyncScreen({
  draft,
  update,
  back,
  go,
  player,
  notify,
  save,
  lockNavigation,
  level,
}: ScreenProps & { level: SyncLevel }) {
  const { t } = useTranslation();
  const doc = draft.doc;
  const latencyRef = useRef(loadLatencyMs());
  const [phase, setPhase] = useState<Phase>('ready');
  const [cursor, setCursor] = useState(0);
  const [startIndex, setStartIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const docRef = useRef(doc);
  docRef.current = doc;
  // The slot whose previous word ended before it started (a silence was marked)
  const gapAtRef = useRef<number | null>(null);

  // Syllable sync needs every line cut into pieces
  const prepared = useMemo(
    () => level !== 'syllable' || doc.lines.every((l) => !lineText(l).trim() || isSyllableLine(l)),
    [doc.lines, level],
  );
  useEffect(() => {
    if (prepared) return;
    update(
      (d) => ({
        ...d,
        doc: {
          ...d.doc,
          lines: d.doc.lines.map((l) => (lineText(l).trim() ? toSyllableLine(l) : l)),
        },
      }),
      { original: true },
    );
  }, [prepared, update]);

  const slots = useMemo(() => buildSlots(doc, level), [doc, level]);
  const lineOrder = useMemo(() => [...new Set(slots.map((s) => s.line))], [slots]);

  // Starts at the first line still waiting for its time
  const initialStart = useRef(false);
  useEffect(() => {
    if (!prepared || initialStart.current || lineOrder.length === 0) return;
    initialStart.current = true;
    const waiting = (l: DocLine) =>
      level === 'line'
        ? l.start === null
        : listOf(l, level).some((s) => s.start === null || s.end === null);
    const first = lineOrder.findIndex((i) => waiting(docRef.current.lines[i]));
    setStartIndex(first === -1 ? 0 : first);
  }, [prepared, lineOrder, level]);

  // The clock on screen
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((n) => n + 1), 200);
    return () => window.clearInterval(timer);
  }, []);

  // The number keys do not take the screen away while times are being marked
  useEffect(() => {
    lockNavigation(phase === 'running');
    return () => lockNavigation(false);
  }, [lockNavigation, phase]);

  // Playback stops with the screen
  useEffect(() => () => void player.pause(), [player.pause]);

  const finish = useCallback(() => {
    setCursor(slots.length);
    setPhase('done');
    void player.pause();
    notify(t('leSyncDone'));
  }, [notify, player, slots.length, t]);

  const mark = useCallback(() => {
    const slot = slots[cursor];
    if (!slot) return;
    const before = cursor > 0 ? slotTime(docRef.current, slots[cursor - 1], level) : null;
    const raw = player.now() - (latencyRef.current / 1000) * player.speed;
    const time = Math.max(0, before === null ? raw : Math.max(raw, before + MIN_STEP_S));
    const keepPreviousEnd = gapAtRef.current === cursor;
    gapAtRef.current = null;
    update((d) => ({ ...d, doc: applyMark(d.doc, slot, time, level, keepPreviousEnd) }), {
      original: true,
    });
    if (cursor + 1 >= slots.length) finish();
    else setCursor(cursor + 1);
  }, [cursor, finish, level, player, slots, update]);

  const undo = useCallback(() => {
    // A silence that was just marked goes first
    if (gapAtRef.current === cursor && slots[cursor]) {
      const slot = slots[cursor];
      gapAtRef.current = null;
      update((d) => ({ ...d, doc: applyGap(d.doc, slot, null, level) }), { original: true });
      return;
    }
    gapAtRef.current = null;
    if (cursor === 0) return;
    const slot = slots[cursor - 1];
    const time = slotTime(docRef.current, slot, level);
    update((d) => ({ ...d, doc: clearMark(d.doc, slot, level) }), { original: true });
    setCursor(cursor - 1);
    if (phase === 'done') setPhase('running');
    if (time !== null) void player.seek(time - REWIND_S);
    if (!player.isPlaying) void player.play();
  }, [cursor, level, phase, player, slots, update]);

  const restartLine = useCallback(() => {
    gapAtRef.current = null;
    const slot = slots[cursor] ?? slots.at(-1);
    if (!slot) return;
    const firstOfLine = slots.findIndex((s) => s.line === slot.line);
    const target =
      cursor === firstOfLine && firstOfLine > 0 ? slots[firstOfLine - 1].line : slot.line;
    const targetFirst = slots.findIndex((s) => s.line === target);
    const lines = docRef.current.lines;
    const reference =
      slotTime(docRef.current, slots[targetFirst], level) ?? lines[target - 1]?.start ?? null;
    update((d) => ({ ...d, doc: clearLine(d.doc, target, level) }), { original: true });
    setCursor(targetFirst);
    setPhase('running');
    void player.play(Math.max(0, (reference ?? player.now() - LEAD_IN_S) - 1));
  }, [cursor, level, player, slots, update]);

  /** The word that was just sung ended here, and the next one has not started: a silence. */
  const markGap = useCallback(() => {
    const slot = slots[cursor];
    const line = slot ? docRef.current.lines[slot.line] : undefined;
    const previous = line ? listOf(line, level)[slot.syllable - 1] : undefined;
    if (
      level === 'line' ||
      !slot ||
      slot.end ||
      !previous ||
      previous.start === null ||
      !/\s$/.test(previous.text)
    ) {
      notify(t('leNoGapHere'));
      return;
    }
    const time = Math.max(0, player.now() - (latencyRef.current / 1000) * player.speed);
    update((d) => ({ ...d, doc: applyGap(d.doc, slot, time, level) }), { original: true });
    gapAtRef.current = cursor;
    notify(t('leGapMarked'));
  }, [cursor, level, notify, player, slots, t, update]);

  const begin = useCallback(() => {
    if (!player.isReady) {
      notify(t('leSongLoading'));
      return;
    }
    const lineIndex = lineOrder[startIndex];
    const slotIndex = slots.findIndex((s) => s.line === lineIndex);
    if (slotIndex < 0) return;
    const lines = docRef.current.lines;
    const ownStart = slotTime(docRef.current, slots[slotIndex], level);
    const previousStart = startIndex > 0 ? lines[lineOrder[startIndex - 1]].start : null;
    const from = ownStart === null ? (previousStart ?? 0) : ownStart - LEAD_IN_S;
    setCursor(slotIndex);
    setPhase('running');
    void player.play(Math.max(0, from));
  }, [level, lineOrder, notify, player, slots, startIndex, t]);

  const saveAndReview = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    const saved = await save();
    setSaving(false);
    if (saved) go({ name: 'review' });
  }, [go, save, saving]);

  useEditorKeys((key, event) => {
    if (!prepared) return false;

    if (key === 'plus' || key === 'minus') {
      player.changeSpeed(key === 'plus' ? 1 : -1);
      return true;
    }

    if (phase === 'ready') {
      if (key === 'up' || key === 'down') {
        setStartIndex(clampIndex(startIndex + (key === 'down' ? 1 : -1), lineOrder.length));
      } else if (key === 'pageup' || key === 'pagedown') {
        setStartIndex(clampIndex(startIndex + (key === 'pagedown' ? 5 : -5), lineOrder.length));
      } else if (key === 'home') setStartIndex(0);
      else if (key === 'end') setStartIndex(lineOrder.length - 1);
      else if ((key === 'enter' || key === 'space') && !event.repeat) begin();
      else if (key === 'back') back();
      return true;
    }

    if (phase === 'done') {
      if ((key === 'enter' || key === 'space') && !event.repeat) void saveAndReview();
      else if (key === 'back') back();
      else if (key === 'left' || key === 'delete') undo();
      return true;
    }

    // Letters do the same as the arrows, for the hand that is already on the keyboard
    if (key === 'letter') {
      const letter = letterOf(event);
      if (letter === 'z') undo();
      else if (letter === 'r') restartLine();
      else if (letter === 'p') {
        if (player.isPlaying) void player.pause();
        else void player.play();
      } else if (letter === 'g' && !event.repeat) markGap();
      return true;
    }

    switch (key) {
      case 'delete':
        undo();
        return true;
      case 'enter':
      case 'space':
        if (event.repeat) return true;
        if (player.isPlaying) mark();
        else void player.play();
        return true;
      case 'right':
        markGap();
        return true;
      case 'left':
        undo();
        return true;
      case 'up':
        restartLine();
        return true;
      case 'down':
        if (player.isPlaying) void player.pause();
        else void player.play();
        return true;
      case 'back':
        void player.pause();
        back();
        return true;
      default:
        return false;
    }
  });

  const current = slots[cursor];
  const currentLine = current?.line ?? -1;
  const position = lineOrder.indexOf(currentLine);
  const focusIndex = phase === 'ready' ? startIndex : position;
  const visible = [focusIndex - 1, focusIndex, focusIndex + 1, focusIndex + 2].filter(
    (i) => i >= 0 && i < lineOrder.length,
  );

  const speedLabel = `${player.speed.toLocaleString(undefined, { maximumFractionDigits: 2 })}×`;
  const progress = phase === 'done' ? 1 : slots.length ? cursor / slots.length : 0;

  const renderLine = (orderIndex: number) => {
    const lineIdx = lineOrder[orderIndex];
    const line = doc.lines[lineIdx];
    const isCurrent = orderIndex === focusIndex;
    const isPast = phase !== 'ready' && orderIndex < position;
    const running = phase === 'running';
    const onThisLine = current?.line === lineIdx;
    const dim = isCurrent ? '' : isPast ? 'opacity-30' : 'opacity-45';

    if (level === 'line') {
      return (
        <div
          key={line.id}
          className={`text-center ${isCurrent ? 'text-[5.4dvh] font-semibold' : 'text-[3.2dvh]'} ${dim}`}
        >
          <div
            className={
              isCurrent && running
                ? 'inline-block rounded-[0.8dvh] bg-white px-[1.4dvh] text-black'
                : ''
            }
          >
            {lineText(line)}
          </div>
          {line.pronunciation?.text && (
            <div className="mt-[0.6dvh] text-[0.5em] font-normal opacity-70">
              {line.pronunciation.text}
            </div>
          )}
        </div>
      );
    }

    const list = listOf(line, level);
    const doneUntil =
      isCurrent && phase !== 'ready' ? (onThisLine ? current.syllable : list.length) : 0;
    const waiting = isCurrent && running && onThisLine && !current.end ? current.syllable : -1;
    const showEnd = isCurrent && running && onThisLine && current.end;

    return (
      <div key={line.id} className={`text-center ${dim}`}>
        {level === 'background' && (
          <div className="mb-[0.8dvh] text-[2.4dvh] opacity-60">{lineText(line)}</div>
        )}
        <SyllablesView
          list={list}
          big={isCurrent}
          doneUntil={doneUntil}
          waiting={waiting}
          showEnd={!!showEnd}
        />
        {level === 'syllable' && !list.some((s) => s.pron) && line.pronunciation?.text && (
          <div className="mt-[0.6dvh] text-[2dvh] opacity-70">{line.pronunciation.text}</div>
        )}
        {level === 'syllable' && line.background.length > 0 && isCurrent && (
          <div className="mt-[0.6dvh] text-[2dvh] opacity-50">
            {line.background.map((s) => s.text).join('')}
          </div>
        )}
      </div>
    );
  };

  const total = lineOrder.length;
  const titleKey = {
    line: 'leSyncLinesTitle',
    syllable: 'leSyncSyllablesTitle',
    background: 'leSyncBackgroundTitle',
  }[level];
  const runningHelp = {
    line: 'leSyncRunningLineHelp',
    syllable: 'leSyncRunningSyllableHelp',
    background: 'leSyncRunningBackgroundHelp',
  }[level];

  return (
    <EditorShell
      title={t(titleKey)}
      subtitle={
        phase === 'ready'
          ? t('leSyncReadyHelp')
          : phase === 'done'
            ? t('leSyncDoneHelp')
            : t(runningHelp)
      }
      hints={
        phase === 'ready'
          ? [
              { keys: '↑ ↓', label: t('leKeyStartLine') },
              { keys: '+ −', label: t('leKeySpeed') },
              { keys: 'Space', label: t('leKeyStart') },
              { keys: 'Esc', label: t('leKeyBack') },
            ]
          : phase === 'done'
            ? [
                { keys: 'Space', label: t('leKeySaveListen') },
                { keys: '←', label: t('leKeyUndo') },
                { keys: 'Esc', label: t('leKeyBack') },
              ]
            : [
                {
                  keys: 'Space',
                  label: level === 'line' ? t('leKeyTapLine') : t('leKeyTapSyllable'),
                },
                { keys: '← / Z', label: t('leKeyUndo') },
                { keys: '↑ / R', label: t('leKeyRestartLine') },
                ...(level === 'line' ? [] : [{ keys: '→ / G', label: t('leKeyGap') }]),
                { keys: '↓ / P', label: t('leKeyPause') },
                { keys: '+ −', label: t('leKeySpeed') },
                { keys: 'Esc', label: t('leKeyStop') },
              ]
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mx-[6dvh] h-[0.5dvh] shrink-0 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-(--app-color) transition-[width] duration-200"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="mt-[1.4dvh] flex shrink-0 items-center justify-center gap-[2dvh] text-[1.8dvh] text-white/60">
          <div>{t('leSpeed', { speed: speedLabel })}</div>
          <div>·</div>
          <div>
            {t('leLineOf', { current: Math.max(1, Math.min(total, focusIndex + 1)), total })}
          </div>
          <div>·</div>
          <div>{formatClock(player.now())}</div>
          {phase === 'running' && !player.isPlaying && (
            <div className="text-amber-300">{t('lePaused')}</div>
          )}
          {phase === 'ready' && !player.isReady && (
            <div className="text-amber-300">{t('leSongLoading')}</div>
          )}
          {saving && <div className="text-amber-300">{t('leSaving')}</div>}
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-[3dvh] px-[6dvh]">
          {prepared ? (
            total === 0 ? (
              <div className="text-center text-[2.4dvh] text-white/60">{t('leNothingToSync')}</div>
            ) : (
              visible.map(renderLine)
            )
          ) : (
            <div className="text-center text-[2.4dvh] text-white/60">…</div>
          )}
        </div>
      </div>
    </EditorShell>
  );
}
