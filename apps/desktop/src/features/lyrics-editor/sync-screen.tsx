import {
  type DocLine,
  formatClock,
  isSyllableLine,
  type LyricsDoc,
  lineText,
  round3,
  toSyllableLine,
} from '@seerial/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenProps } from './types';
import { EditorShell } from './ui';
import { clampIndex, useEditorKeys } from './use-editor-keys';
import { loadLatencyMs } from './use-sync-player';

interface Slot {
  /** Index in `doc.lines` */
  line: number;
  /** Syllable index; `end` marks where the line stops */
  syllable: number;
  end: boolean;
}

type Phase = 'ready' | 'running' | 'done';

const MIN_STEP_S = 0.02;
const PROVISIONAL_END_S = 0.3;
const LEAD_IN_S = 3;
const REWIND_S = 1.2;

function buildSlots(doc: LyricsDoc, level: 'line' | 'syllable'): Slot[] {
  const slots: Slot[] = [];
  doc.lines.forEach((line, index) => {
    if (!lineText(line).trim()) return;
    if (level === 'line' || !isSyllableLine(line)) {
      slots.push({ line: index, syllable: 0, end: false });
      return;
    }
    line.syllables.forEach((_, s) => {
      slots.push({ line: index, syllable: s, end: false });
    });
    slots.push({ line: index, syllable: line.syllables.length, end: true });
  });
  return slots;
}

function slotTime(doc: LyricsDoc, slot: Slot): number | null {
  const line = doc.lines[slot.line];
  if (!line) return null;
  if (!isSyllableLine(line)) return line.start;
  if (slot.end) return line.syllables.at(-1)?.end ?? null;
  return line.syllables[slot.syllable]?.start ?? null;
}

/** Puts a time on a slot and keeps the rest of the line consistent. */
function applyMark(
  doc: LyricsDoc,
  slot: Slot,
  time: number,
  level: 'line' | 'syllable',
  keepPreviousEnd = false,
): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[slot.line];
  if (!old) return doc;
  let line: DocLine = { ...old };

  if (level === 'line' || !isSyllableLine(old)) {
    const delta = old.start === null ? 0 : time - old.start;
    if (isSyllableLine(old) && old.start !== null) {
      // The line moves as a whole: its syllables keep their place inside it
      const shift = (s: DocLine['syllables'][number]) => ({
        ...s,
        start: s.start === null ? null : round3(s.start + delta),
        end: s.end === null ? null : round3(s.end + delta),
      });
      line.syllables = old.syllables.map(shift);
      line.background = old.background.map(shift);
      line.end = old.end === null ? null : round3(old.end + delta);
    } else {
      line.end = null;
    }
    line.start = round3(time);
  } else if (slot.end) {
    const syllables = old.syllables.map((s) => ({ ...s }));
    const last = syllables.at(-1);
    if (last) last.end = round3(time);
    line = { ...line, syllables, start: syllables[0]?.start ?? line.start, end: round3(time) };
  } else {
    const syllables = old.syllables.map((s) => ({ ...s }));
    syllables[slot.syllable].start = round3(time);
    syllables[slot.syllable].end = round3(time + PROVISIONAL_END_S);
    // A silence marked after the word before keeps the end it was given
    if (slot.syllable > 0 && !keepPreviousEnd) syllables[slot.syllable - 1].end = round3(time);
    line = {
      ...line,
      syllables,
      start: syllables[0].start,
      end: round3(time + PROVISIONAL_END_S),
    };
  }

  lines[slot.line] = line;
  return { ...doc, lines };
}

/** Ends the syllable before the one waiting for its tap: there is a silence after that word. */
function applyGap(doc: LyricsDoc, slot: Slot, time: number | null): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[slot.line];
  if (!old || slot.syllable < 1) return doc;
  const syllables = old.syllables.map((s) => ({ ...s }));
  const previous = syllables[slot.syllable - 1];
  if (previous.start === null) return doc;
  // `null` takes the gap away: the word goes on until the next one starts
  previous.end = round3(
    time === null
      ? previous.start + PROVISIONAL_END_S
      : Math.max(time, previous.start + MIN_STEP_S),
  );
  lines[slot.line] = { ...old, syllables };
  return { ...doc, lines };
}

function clearMark(doc: LyricsDoc, slot: Slot): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[slot.line];
  if (!old) return doc;
  if (!isSyllableLine(old)) {
    lines[slot.line] = { ...old, start: null, end: null };
  } else if (slot.end) {
    const last = old.syllables.at(-1);
    lines[slot.line] = {
      ...old,
      end: last?.start == null ? null : round3(last.start + PROVISIONAL_END_S),
      syllables: old.syllables.map((s, i) =>
        i === old.syllables.length - 1 && s.start !== null
          ? { ...s, end: round3(s.start + PROVISIONAL_END_S) }
          : s,
      ),
    };
  } else {
    const syllables = old.syllables.map((s, i) =>
      i === slot.syllable ? { ...s, start: null, end: null } : s,
    );
    const first = syllables[0]?.start ?? null;
    lines[slot.line] = { ...old, syllables, start: first, end: first === null ? null : old.end };
  }
  return { ...doc, lines };
}

function clearLine(doc: LyricsDoc, lineIndex: number): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[lineIndex];
  if (!old) return doc;
  lines[lineIndex] = {
    ...old,
    start: null,
    end: null,
    syllables: old.syllables.map((s) => ({ ...s, start: null, end: null })),
  };
  return { ...doc, lines };
}

export default function SyncScreen({
  draft,
  update,
  back,
  player,
  notify,
  level,
}: ScreenProps & { level: 'line' | 'syllable' }) {
  const { t } = useTranslation();
  const doc = draft.doc;
  const latencyRef = useRef(loadLatencyMs());
  const [phase, setPhase] = useState<Phase>('ready');
  const [cursor, setCursor] = useState(0);
  const [startIndex, setStartIndex] = useState(0);
  const docRef = useRef(doc);
  docRef.current = doc;
  // The slot whose previous word ended before it started (a silence was marked)
  const gapAtRef = useRef<number | null>(null);

  // Syllable sync needs every line cut into pieces
  const prepared = useMemo(
    () => level === 'line' || doc.lines.every((l) => !lineText(l).trim() || isSyllableLine(l)),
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
    const first = lineOrder.findIndex((i) => docRef.current.lines[i].start === null);
    setStartIndex(first === -1 ? 0 : first);
  }, [prepared, lineOrder]);

  // The clock on screen
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setTick((n) => n + 1), 200);
    return () => window.clearInterval(timer);
  }, []);

  // Playback stops with the screen
  useEffect(() => () => void player.pause(), [player.pause]);

  const mark = useCallback(() => {
    const slot = slots[cursor];
    if (!slot) return;
    const before = cursor > 0 ? slotTime(docRef.current, slots[cursor - 1]) : null;
    const raw = player.now() - (latencyRef.current / 1000) * player.speed;
    const time = Math.max(0, before === null ? raw : Math.max(raw, before + MIN_STEP_S));
    const keepPreviousEnd = gapAtRef.current === cursor;
    gapAtRef.current = null;
    update((d) => ({ ...d, doc: applyMark(d.doc, slot, time, level, keepPreviousEnd) }), {
      original: true,
    });
    if (cursor + 1 >= slots.length) {
      setCursor(slots.length);
      setPhase('done');
      void player.pause();
      notify(t('leSyncDone'));
    } else {
      setCursor(cursor + 1);
    }
  }, [cursor, level, notify, player, slots, t, update]);

  const undo = useCallback(() => {
    // A silence that was just marked goes first
    if (gapAtRef.current === cursor && slots[cursor]) {
      const slot = slots[cursor];
      gapAtRef.current = null;
      update((d) => ({ ...d, doc: applyGap(d.doc, slot, null) }), { original: true });
      return;
    }
    gapAtRef.current = null;
    if (cursor === 0) return;
    const slot = slots[cursor - 1];
    const time = slotTime(docRef.current, slot);
    update((d) => ({ ...d, doc: clearMark(d.doc, slot) }), { original: true });
    setCursor(cursor - 1);
    if (phase === 'done') setPhase('running');
    if (time !== null) void player.seek(time - REWIND_S);
    if (!player.isPlaying) void player.play();
  }, [cursor, phase, player, slots, update]);

  const restartLine = useCallback(() => {
    gapAtRef.current = null;
    const slot = slots[cursor] ?? slots.at(-1);
    if (!slot) return;
    const firstOfLine = slots.findIndex((s) => s.line === slot.line);
    const target =
      cursor === firstOfLine && firstOfLine > 0 ? slots[firstOfLine - 1].line : slot.line;
    const targetFirst = slots.findIndex((s) => s.line === target);
    const lines = docRef.current.lines;
    const reference = lines[target].start ?? lines[target - 1]?.start ?? null;
    update((d) => ({ ...d, doc: clearLine(d.doc, target) }), { original: true });
    setCursor(targetFirst);
    setPhase('running');
    void player.play(Math.max(0, (reference ?? player.now() - LEAD_IN_S) - 1));
  }, [cursor, player, slots, update]);

  /** The word that was just sung ended here, and the next one has not started: a silence. */
  const markGap = useCallback(() => {
    const slot = slots[cursor];
    const line = slot ? docRef.current.lines[slot.line] : undefined;
    const previous = line?.syllables[slot ? slot.syllable - 1 : -1];
    if (
      level !== 'syllable' ||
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
    update((d) => ({ ...d, doc: applyGap(d.doc, slot, time) }), { original: true });
    gapAtRef.current = cursor;
    notify(t('leGapMarked'));
  }, [cursor, level, notify, player, slots, t, update]);

  const begin = useCallback(() => {
    const lineIndex = lineOrder[startIndex];
    const slotIndex = slots.findIndex((s) => s.line === lineIndex);
    if (slotIndex < 0) return;
    const lines = docRef.current.lines;
    const ownStart = lines[lineIndex].start;
    const previousStart = startIndex > 0 ? lines[lineOrder[startIndex - 1]].start : null;
    const from = ownStart === null ? (previousStart ?? 0) : ownStart - LEAD_IN_S;
    setCursor(slotIndex);
    setPhase('running');
    void player.play(Math.max(0, from));
  }, [lineOrder, player, slots, startIndex]);

  useEditorKeys((key, event) => {
    if (!prepared) return false;

    if (key === 'plus' || key === 'minus') {
      player.changeSpeed(key === 'plus' ? 1 : -1);
      return true;
    }

    if (phase === 'ready') {
      if (key === 'up' || key === 'down') {
        setStartIndex(clampIndex(startIndex + (key === 'down' ? 1 : -1), lineOrder.length));
      } else if (key === 'enter') begin();
      else if (key === 'back') back();
      return true;
    }

    if (phase === 'done') {
      if (key === 'enter' || key === 'back') back();
      else if (key === 'left' || key === 'delete') undo();
      return true;
    }

    switch (key) {
      case 'enter':
        if (event.repeat) return true;
        if (player.isPlaying) mark();
        else void player.play();
        return true;
      case 'right':
        markGap();
        return true;
      case 'left':
      case 'delete':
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
  const visible = (
    phase === 'ready'
      ? [startIndex - 1, startIndex, startIndex + 1, startIndex + 2]
      : [position - 1, position, position + 1, position + 2]
  ).filter((i) => i >= 0 && i < lineOrder.length);

  const speedLabel = `${player.speed.toLocaleString(undefined, { maximumFractionDigits: 2 })}×`;

  const renderLine = (orderIndex: number) => {
    const lineIdx = lineOrder[orderIndex];
    const line = doc.lines[lineIdx];
    const isCurrent = phase === 'ready' ? orderIndex === startIndex : lineIdx === currentLine;
    const isPast = phase !== 'ready' && orderIndex < position;

    if (level === 'syllable' && isSyllableLine(line)) {
      return (
        <div
          key={line.id}
          className={`text-center ${isCurrent ? '' : 'opacity-45'} ${isPast ? 'opacity-30' : ''}`}
        >
          <div className={isCurrent ? 'text-[5.4dvh] font-semibold' : 'text-[3.2dvh]'}>
            {line.syllables.map((s, i) => {
              const done =
                isCurrent &&
                phase !== 'ready' &&
                (current?.line !== lineIdx || i < current.syllable);
              const waiting =
                isCurrent &&
                phase === 'running' &&
                current?.line === lineIdx &&
                !current.end &&
                i === current.syllable;
              return (
                <div
                  key={`${i}-${s.text}`}
                  className={`inline transition-colors ${
                    done
                      ? 'text-(--app-color)'
                      : waiting
                        ? 'rounded-[0.6dvh] bg-white text-black'
                        : ''
                  }`}
                >
                  {s.text.trimEnd()}
                  {/\s$/.test(s.text) ? (
                    ' '
                  ) : (
                    <div className="inline opacity-30">{isCurrent ? '·' : ''}</div>
                  )}
                </div>
              );
            })}
            {isCurrent && phase === 'running' && current?.end && current.line === lineIdx && (
              <div className="ml-[1dvh] inline rounded-[0.6dvh] bg-white px-[1dvh] text-black">
                ▮
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        key={line.id}
        className={`text-center ${isCurrent ? 'text-[5.4dvh] font-semibold' : 'text-[3.2dvh] opacity-45'} ${isPast ? 'opacity-30' : ''}`}
      >
        <div
          className={
            isCurrent && phase === 'running'
              ? 'inline-block rounded-[0.8dvh] bg-white px-[1.4dvh] text-black'
              : ''
          }
        >
          {lineText(line)}
        </div>
      </div>
    );
  };

  const total = lineOrder.length;

  return (
    <EditorShell
      title={level === 'syllable' ? t('leSyncSyllablesTitle') : t('leSyncLinesTitle')}
      subtitle={
        phase === 'ready'
          ? t('leSyncReadyHelp')
          : phase === 'done'
            ? t('leSyncDoneHelp')
            : level === 'syllable'
              ? t('leSyncRunningSyllableHelp')
              : t('leSyncRunningLineHelp')
      }
      hints={
        phase === 'ready'
          ? [
              { keys: '↑ ↓', label: t('leKeyStartLine') },
              { keys: '+ −', label: t('leKeySpeed') },
              { keys: 'Enter', label: t('leKeyStart') },
              { keys: 'Esc', label: t('leKeyBack') },
            ]
          : phase === 'done'
            ? [
                { keys: 'Enter', label: t('leKeyFinish') },
                { keys: '← / Del', label: t('leKeyUndo') },
              ]
            : [
                {
                  keys: 'Enter',
                  label: level === 'syllable' ? t('leKeyTapSyllable') : t('leKeyTapLine'),
                },
                { keys: '← / Del', label: t('leKeyUndo') },
                { keys: '↑', label: t('leKeyRestartLine') },
                ...(level === 'syllable' ? [{ keys: '→', label: t('leKeyGap') }] : []),
                { keys: '↓', label: t('leKeyPause') },
                { keys: '+ −', label: t('leKeySpeed') },
                { keys: 'Esc', label: t('leKeyStop') },
              ]
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-center gap-[2dvh] text-[1.8dvh] text-white/60">
          <div>{t('leSpeed', { speed: speedLabel })}</div>
          <div>·</div>
          <div>
            {t('leLineOf', {
              current: Math.max(1, (phase === 'ready' ? startIndex : position) + 1),
              total,
            })}
          </div>
          <div>·</div>
          <div>{formatClock(player.now())}</div>
          {phase === 'running' && !player.isPlaying && (
            <div className="text-amber-300">{t('lePaused')}</div>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-[2.6dvh] px-[6dvh]">
          {prepared ? (
            visible.map(renderLine)
          ) : (
            <div className="text-center text-[2.4dvh] text-white/60">…</div>
          )}
        </div>
      </div>
    </EditorShell>
  );
}
