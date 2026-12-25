import {
  backgroundText,
  type DocLine,
  type DocSyllable,
  lineText,
  type SyncSlot,
  type SyncTarget,
  syncPieces,
} from '@seerial/domain';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Press } from './ui';
import { useClock } from './use-clock';

/** `sync`: the slot waits for its tap. `listen`: the song leads. `still`: the slot is a cursor. */
export type StageMode = 'sync' | 'listen' | 'still';

const formatTime = (value: number | null) =>
  value === null ? '–' : `${Math.floor(value / 60)}:${(value % 60).toFixed(2).padStart(5, '0')}`;

function pieceTone({
  piece,
  isSlot,
  isPast,
  mode,
  now,
}: {
  piece: DocSyllable;
  isSlot: boolean;
  isPast: boolean;
  mode: StageMode;
  now: number;
}): string {
  if (mode === 'sync') {
    if (isSlot) return 'bg-white text-black shadow-lg';
    return isPast ? 'text-(--app-color)' : 'text-white/85';
  }
  if (mode === 'listen') {
    if (piece.start === null || now < piece.start) return 'text-white/85';
    const sounding = piece.end === null || now < piece.end;
    return sounding ? 'bg-(--app-color) text-black' : 'text-(--app-color)';
  }
  if (isSlot) return 'bg-white text-black';
  return piece.start === null ? 'text-white/45' : 'text-white';
}

/** The moment a line stops, as one more thing to mark */
function EndMark({
  active,
  time,
  onPress,
}: {
  active: boolean;
  time: string;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Press onPress={onPress} className="ml-[1.4dvh] flex flex-col items-center">
      <div
        className={`flex h-[7.4dvh] items-center rounded-[0.8dvh] px-[1.2dvh] text-[1.8dvh] font-semibold ${
          active
            ? 'bg-white text-black shadow-lg'
            : 'border border-dashed border-white/25 text-white/40'
        }`}
      >
        {t('leLineEnd')}
      </div>
      <div className="mt-[0.4dvh] text-[1.4dvh] tabular-nums text-white/50">{time}</div>
    </Press>
  );
}

function Pieces({
  pieces,
  slot,
  mode,
  now,
  silence,
  onPiece,
}: {
  pieces: DocSyllable[];
  slot: SyncSlot;
  mode: StageMode;
  now: () => number;
  silence: boolean;
  onPiece: (piece: number) => void;
}) {
  const time = useClock(now);
  const withPron = pieces.some((s) => s.pron?.trim());

  return (
    <div className="flex flex-wrap items-start justify-center gap-y-[1.4dvh]">
      {pieces.map((piece, i) => {
        const isSlot = i === slot.piece;
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: the position is what identifies a syllable
            key={i}
            className={`flex items-start ${/\s$/.test(piece.text) ? 'mr-[1.8dvh]' : ''}`}
          >
            {isSlot && silence && (
              <div className="mr-[1dvh] self-center rounded-full bg-amber-300/90 px-[1dvh] text-[1.8dvh] font-bold text-black">
                ⏸
              </div>
            )}
            <Press onPress={() => onPiece(i)} className="flex flex-col items-center">
              <div
                className={`flex min-h-[7.4dvh] flex-col items-center justify-center rounded-[0.8dvh] px-[0.7dvh] ${pieceTone(
                  { piece, isSlot, isPast: i < slot.piece, mode, now: time },
                )}`}
              >
                <div className="text-[5dvh] leading-tight font-semibold">
                  {(withPron ? piece.pron?.trim() : piece.text.trim()) || '·'}
                </div>
                {withPron && (
                  <div className="text-[2.2dvh] leading-tight opacity-70">{piece.text.trim()}</div>
                )}
              </div>
              <div
                title={piece.estimated ? '≈' : undefined}
                className={`mt-[0.4dvh] text-[1.4dvh] tabular-nums ${piece.estimated ? 'text-amber-200' : 'text-white/50'}`}
              >
                {mode === 'sync' && i >= slot.piece
                  ? '\u00a0'
                  : `${piece.estimated ? '≈ ' : ''}${formatTime(piece.start)}`}
              </div>
            </Press>
          </div>
        );
      })}
      <EndMark
        active={mode !== 'listen' && slot.piece >= pieces.length}
        time={mode === 'sync' ? '\u00a0' : formatTime(pieces.at(-1)?.end ?? null)}
        onPress={() => onPiece(pieces.length)}
      />
    </div>
  );
}

const plain = (line: DocLine, target: SyncTarget) =>
  (target === 'background' ? backgroundText(line) : lineText(line)).trim() || '♪';

/**
 * The line in hand, big, between the ones around it. `editor` takes the place of the line while it
 * is being written.
 */
export default function Stage({
  lines,
  slot,
  target,
  mode,
  silence,
  now,
  editor,
  onLine,
  onPiece,
}: {
  lines: DocLine[];
  slot: SyncSlot;
  target: SyncTarget;
  mode: StageMode;
  silence: boolean;
  now: () => number;
  editor: ReactNode;
  onLine: (index: number) => void;
  onPiece: (piece: number) => void;
}) {
  const line = lines[slot.line];
  if (!line) return null;
  const pieces = syncPieces(line, target);

  const around = (offset: number, className: string) => {
    const index = slot.line + offset;
    const other = lines[index];
    // The place is kept, so the line in hand does not jump at the first and last ones
    if (!other) return <div className={`min-h-[1.4em] ${className}`} />;
    return (
      <Press
        onPress={() => onLine(index)}
        className={`min-h-[1.4em] w-full truncate text-center! ${className}`}
      >
        {plain(other, target)}
      </Press>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center gap-[1.6dvh] overflow-hidden px-[4dvh]">
      {around(-1, 'text-[2.6dvh]! text-white/30')}
      <div className="py-[1.4dvh]">
        {editor ?? (
          <>
            {target === 'background' && (
              <div className="mb-[1dvh] text-center text-[2.4dvh] text-white/55">
                {lineText(line)}
              </div>
            )}
            {pieces.length > 0 ? (
              <Pieces
                pieces={pieces}
                slot={slot}
                mode={mode}
                now={now}
                silence={silence}
                onPiece={onPiece}
              />
            ) : (
              <div className="text-center">
                <div
                  className={`inline-block rounded-[0.8dvh] px-[1.4dvh] text-[5dvh] leading-tight font-semibold ${
                    mode === 'sync' ? 'bg-white text-black' : ''
                  }`}
                >
                  {plain(line, target)}
                </div>
                <div className="mt-[0.6dvh] text-[1.6dvh] tabular-nums text-white/50">
                  {formatTime(line.start)}
                </div>
              </div>
            )}
            {!pieces.some((s) => s.pron) && line.pronunciation?.text && (
              <div className="mt-[0.8dvh] text-center text-[2.2dvh] text-white/60">
                {line.pronunciation.text}
              </div>
            )}
            {target !== 'background' && line.background.length > 0 && (
              <div className="mt-[0.8dvh] text-center text-[2.2dvh] text-white/45">
                ({backgroundText(line)})
              </div>
            )}
          </>
        )}
      </div>
      {around(1, 'text-[3dvh]! text-white/55')}
      {around(2, 'text-[2.4dvh]! text-white/30')}
    </div>
  );
}
