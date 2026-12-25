import {
  type DocLine,
  lineText,
  resolveLineEnd,
  type SyncSlot,
  type SyncTarget,
} from '@seerial/domain';
import type { MouseEvent } from 'react';
import { Press } from './ui';
import { useClock } from './use-clock';

const WINDOW_S = 12;
const GRID_S = 1;

/**
 * The lyrics in time: a strip that moves with the song, the playhead a third of the way in. Above,
 * the lines; below, their syllables. The gaps are the silences. A click goes to that moment.
 */
export default function LyricsTimeline({
  lines,
  target,
  slot,
  now,
  onSeek,
}: {
  lines: DocLine[];
  target: SyncTarget;
  slot: SyncSlot;
  now: () => number;
  onSeek: (time: number) => void;
}) {
  const position = useClock(now);
  const from = position - WINDOW_S / 3;
  const to = from + WINDOW_S;
  const percent = (time: number) => ((time - from) / WINDOW_S) * 100;
  const box = (start: number, end: number) => ({
    left: `${percent(start)}%`,
    width: `${Math.max(0.25, percent(end) - percent(start))}%`,
  });

  const seek = (event: MouseEvent<HTMLButtonElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    onSeek(Math.max(0, from + ((event.clientX - left) / width) * WINDOW_S));
  };

  const firstMark = Math.max(0, Math.ceil(from / GRID_S) * GRID_S);
  const marks: number[] = [];
  for (let time = firstMark; time < to; time += GRID_S) marks.push(time);

  return (
    <Press
      onPress={seek}
      className="relative mx-[3dvh] block h-[8.4dvh] overflow-hidden rounded-[1dvh] bg-white/6"
      style={{ width: 'calc(100% - 6dvh)' }}
    >
      {marks.map((time) => (
        <div
          key={time}
          className={`absolute inset-y-0 w-px ${time % 5 === 0 ? 'bg-white/20' : 'bg-white/8'}`}
          style={{ left: `${percent(time)}%` }}
        >
          {time % 5 === 0 && (
            <div className="absolute bottom-0 left-[0.4dvh] text-[1.1dvh] tabular-nums text-white/40">
              {Math.floor(time / 60)}:{String(time % 60).padStart(2, '0')}
            </div>
          )}
        </div>
      ))}
      {lines.map((line, index) => {
        if (line.start === null) return null;
        const end = resolveLineEnd(lines, index) ?? line.start;
        if (Math.max(end, line.start + 1) < from || line.start > to) return null;
        const selected = index === slot.line;
        const pieces = target === 'background' ? line.background : line.syllables;
        return (
          <div key={line.id}>
            <div
              className={`absolute top-[0.6dvh] h-[2.4dvh] overflow-hidden rounded-[0.5dvh] px-[0.6dvh] text-[1.3dvh] leading-[2.4dvh] whitespace-nowrap ${
                selected ? 'bg-(--app-color) font-medium text-black' : 'bg-white/18 text-white/75'
              }`}
              style={box(line.start, end)}
            >
              {lineText(line)}
            </div>
            {pieces.map((piece, i) => {
              if (piece.start === null) return null;
              const active = selected && i === slot.piece;
              return (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: the position is what identifies a syllable
                  key={i}
                  className={`absolute top-[3.4dvh] h-[2.8dvh] overflow-hidden rounded-[0.4dvh] border-l-[0.2dvh] px-[0.3dvh] text-[1.4dvh] leading-[2.8dvh] whitespace-nowrap ${
                    active
                      ? 'z-1 border-white bg-white text-black'
                      : selected
                        ? 'border-white/80 bg-(--app-color)/45 text-white'
                        : 'border-white/40 bg-white/12 text-white/65'
                  } ${piece.estimated ? 'border-dashed opacity-70' : ''}`}
                  style={box(piece.start, piece.end ?? Math.max(piece.start + 0.1, position))}
                >
                  {piece.text.trim()}
                </div>
              );
            })}
          </div>
        );
      })}
      <div
        className="absolute inset-y-0 z-2 w-[0.25dvh] bg-red-400"
        style={{ left: `${percent(position)}%` }}
      />
    </Press>
  );
}
