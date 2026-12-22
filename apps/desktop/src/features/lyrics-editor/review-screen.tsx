import {
  type DocLine,
  fitLineToSyllables,
  isSyllableLine,
  type LyricsDoc,
  lineText,
  round3,
} from '@seerial/domain';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenProps } from './types';
import { EditorShell } from './ui';
import { clampIndex, useEditorKeys } from './use-editor-keys';

const STEP_S = 0.05;
const MIN_GAP_S = 0.02;
const LEAD_IN_S = 1.5;

const fmt = (value: number | null) =>
  value === null ? '–' : `${Math.floor(value / 60)}:${(value % 60).toFixed(2).padStart(5, '0')}`;

/** Moves the start of a piece (or the end of the line, when `piece` is past the last syllable). */
function nudge(doc: LyricsDoc, lineIndex: number, piece: number, delta: number): LyricsDoc {
  const lines = doc.lines.slice();
  const old = lines[lineIndex];
  if (!old) return doc;

  if (!isSyllableLine(old)) {
    if (old.start === null) return doc;
    const start = Math.max(0, round3(old.start + delta));
    lines[lineIndex] = {
      ...old,
      start,
      end: old.end === null ? null : round3(old.end + (start - old.start)),
    };
    return { ...doc, lines };
  }

  const syllables = old.syllables.map((s) => ({ ...s }));
  if (piece >= syllables.length) {
    const last = syllables.at(-1);
    if (!last || last.end === null) return doc;
    last.end = Math.max((last.start ?? 0) + MIN_GAP_S, round3(last.end + delta));
  } else {
    const target = syllables[piece];
    if (target.start === null) return doc;
    const previous = syllables[piece - 1];
    const floor = previous?.start == null ? 0 : previous.start + MIN_GAP_S;
    const ceiling = (target.end ?? Number.POSITIVE_INFINITY) - MIN_GAP_S;
    const next = Math.min(ceiling, Math.max(floor, round3(target.start + delta)));
    // A piece that started where the one before ended keeps touching it
    if (previous && previous.end !== null && Math.abs(previous.end - target.start) < 0.005) {
      previous.end = next;
    }
    target.start = next;
  }
  lines[lineIndex] = fitLineToSyllables({ ...old, syllables });
  return { ...doc, lines };
}

/** Listen to the synced lyrics and move any piece that is off. */
export default function ReviewScreen({ draft, update, back, player }: ScreenProps) {
  const { t } = useTranslation();
  const doc = draft.doc;
  const order = useMemo(
    () => doc.lines.map((l, i) => (lineText(l).trim() ? i : -1)).filter((i) => i >= 0),
    [doc.lines],
  );
  const [position, setPosition] = useState(0);
  const [piece, setPiece] = useState(0);
  const [previewing, setPreviewing] = useState(false);
  const [now, setNow] = useState(0);
  const docRef = useRef(doc);
  docRef.current = doc;

  const lineIndex = order[position];
  const line: DocLine | undefined = doc.lines[lineIndex];
  const pieceCount = line && isSyllableLine(line) ? line.syllables.length + 1 : 1;

  useEffect(() => () => void player.pause(), [player.pause]);

  // While previewing, the cursor follows the song
  useEffect(() => {
    if (!previewing) return;
    const timer = window.setInterval(() => {
      const time = player.now();
      setNow(time);
      const lines = docRef.current.lines;
      let found = -1;
      order.forEach((lineIdx, i) => {
        const start = lines[lineIdx].start;
        if (start !== null && start <= time + 0.05) found = i;
      });
      if (found >= 0) setPosition(found);
    }, 50);
    return () => window.clearInterval(timer);
  }, [previewing, order, player]);

  const stopPreview = useCallback(() => {
    setPreviewing(false);
    void player.pause();
  }, [player]);

  const startPreview = useCallback(() => {
    const start = line?.start ?? 0;
    setPreviewing(true);
    void player.play(Math.max(0, start - LEAD_IN_S));
  }, [line?.start, player]);

  useEditorKeys((key) => {
    if (key === 'back') {
      if (previewing) stopPreview();
      else back();
      return true;
    }
    if (key === 'enter' || key === 'space') {
      if (previewing) stopPreview();
      else startPreview();
      return true;
    }
    if (key === 'plus' && !previewing && line) {
      update((d) => ({ ...d, doc: nudge(d.doc, lineIndex, piece, STEP_S) }), { original: true });
      return true;
    }
    if (key === 'minus' && !previewing && line) {
      update((d) => ({ ...d, doc: nudge(d.doc, lineIndex, piece, -STEP_S) }), { original: true });
      return true;
    }
    if (key === 'up' || key === 'down') {
      if (previewing) stopPreview();
      setPosition(clampIndex(position + (key === 'down' ? 1 : -1), order.length));
      setPiece(0);
      return true;
    }
    if (key === 'left' || key === 'right') {
      if (previewing) stopPreview();
      setPiece(clampIndex(piece + (key === 'right' ? 1 : -1), pieceCount));
      return true;
    }
    return true;
  });

  const window5 = [-2, -1, 0, 1, 2]
    .map((d) => position + d)
    .filter((i) => i >= 0 && i < order.length);

  return (
    <EditorShell
      title={t('leReviewTitle')}
      subtitle={previewing ? t('leReviewPlaying') : t('leReviewHelp')}
      hints={[
        { keys: '↑ ↓', label: t('leKeyLine') },
        { keys: '← →', label: t('leKeyPiece') },
        { keys: '+ −', label: t('leKeyNudge') },
        { keys: 'Space', label: previewing ? t('leKeyStopListening') : t('leKeyListen') },
        { keys: 'Ctrl+S', label: t('leKeySave') },
        { keys: 'Tab', label: t('leKeyNextStep') },
        { keys: 'Esc', label: t('leKeyBack') },
      ]}
    >
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-[2.4dvh] px-[6dvh]">
        {window5.map((orderIndex) => {
          const idx = order[orderIndex];
          const l = doc.lines[idx];
          const selected = orderIndex === position;

          if (!isSyllableLine(l)) {
            return (
              <div
                key={l.id}
                className={`text-center ${selected ? 'text-[4.6dvh] font-semibold' : 'text-[2.8dvh] opacity-40'}`}
              >
                {lineText(l)}
                {selected && (
                  <div className="mt-[0.6dvh] text-[1.8dvh] font-normal tabular-nums text-white/60">
                    {fmt(l.start)} → {fmt(l.end)}
                  </div>
                )}
              </div>
            );
          }

          return (
            <div key={l.id} className={`text-center ${selected ? '' : 'text-[2.8dvh] opacity-40'}`}>
              <div className="flex flex-wrap items-start justify-center gap-x-[0.4dvh]">
                {l.syllables.map((s, i) => {
                  const playing =
                    previewing &&
                    s.start !== null &&
                    s.end !== null &&
                    now >= s.start &&
                    now < s.end;
                  const passed = previewing && s.end !== null && now >= s.end;
                  const cursorHere = selected && !previewing && i === piece;
                  return (
                    <div key={`${i}-${s.text}`} className="flex flex-col items-center">
                      <div
                        className={`rounded-[0.6dvh] px-[0.4dvh] ${selected ? 'text-[4.6dvh] font-semibold' : ''} ${
                          cursorHere
                            ? 'bg-white text-black'
                            : playing
                              ? 'bg-(--app-color) text-white'
                              : passed
                                ? 'text-(--app-color)'
                                : ''
                        } ${s.start === null ? 'opacity-40' : ''}`}
                      >
                        {s.pron?.trim() ? (
                          <div className="flex flex-col items-center">
                            <div>{s.pron.trim()}</div>
                            <div
                              className={
                                selected ? 'text-[2.2dvh] opacity-60' : 'text-[1.6dvh] opacity-60'
                              }
                            >
                              {s.text.trim() || '·'}
                            </div>
                          </div>
                        ) : (
                          s.text.trimEnd() || '·'
                        )}
                      </div>
                      {selected && (
                        <div
                          className={`text-[1.3dvh] tabular-nums ${cursorHere ? 'text-white' : 'text-white/45'}`}
                        >
                          {fmt(s.start)}
                        </div>
                      )}
                    </div>
                  );
                })}
                {selected && (
                  <div className="flex flex-col items-center">
                    <div
                      className={`rounded-[0.6dvh] px-[0.8dvh] text-[4.6dvh] ${!previewing && piece === l.syllables.length ? 'bg-white text-black' : 'text-white/40'}`}
                    >
                      ▮
                    </div>
                    <div className="text-[1.3dvh] tabular-nums text-white/45">
                      {fmt(l.syllables.at(-1)?.end ?? null)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </EditorShell>
  );
}
