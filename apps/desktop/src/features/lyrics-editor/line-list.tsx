import {
  backgroundText,
  type DocLine,
  formatClock,
  type LineSyncState,
  lineSyncState,
  lineText,
  type SyncTarget,
} from '@seerial/domain';
import { memo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Chip, Press } from './ui';

/** Full: synced. Half: left halfway. Empty: waiting. */
function StateDot({ state }: { state: LineSyncState }) {
  if (state === 'empty') return <div className="size-[1.1dvh] shrink-0" />;
  return (
    <div
      className={`size-[1.1dvh] shrink-0 rounded-full border-[0.2dvh] ${
        state === 'done'
          ? 'border-emerald-400 bg-emerald-400'
          : state === 'partial'
            ? 'border-amber-300 bg-linear-to-r from-amber-300 from-50% to-transparent to-50%'
            : 'border-white/35'
      }`}
    />
  );
}

const LineRow = memo(function LineRow({
  line,
  index,
  target,
  selected,
  onSelect,
  onEdit,
}: {
  line: DocLine;
  index: number;
  target: SyncTarget;
  selected: boolean;
  onSelect: (index: number) => void;
  onEdit: (index: number) => void;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [selected]);
  const background = backgroundText(line);

  return (
    <div ref={ref}>
      <Press
        onPress={() => onSelect(index)}
        onDoublePress={() => onEdit(index)}
        className={`mb-[0.3dvh] flex w-full items-center gap-[1.2dvh] rounded-[1dvh] px-[1.4dvh] py-[0.8dvh] ${
          selected ? 'bg-white/16 ring-1 ring-white/30 ring-inset' : 'hover:bg-white/8'
        }`}
      >
        <StateDot state={lineSyncState(line, target)} />
        <div className="w-[6dvh] shrink-0 text-[1.5dvh] tabular-nums text-white/45">
          {line.start === null ? '–' : formatClock(line.start)}
        </div>
        <div className="min-w-0 flex-1">
          <div className={`truncate text-[1.9dvh] ${selected ? 'font-medium' : 'text-white/80'}`}>
            {lineText(line).trim() || '♪'}
          </div>
          {background && <div className="truncate text-[1.5dvh] text-white/45">({background})</div>}
        </div>
        {line.agent === 'v2' && <Chip tone="accent">{t('leVoice2')}</Chip>}
      </Press>
    </div>
  );
});

/** Every line of the lyrics, with how far each one has got */
export default function LineList({
  lines,
  target,
  selected,
  dimmed,
  onSelect,
  onEdit,
}: {
  lines: DocLine[];
  target: SyncTarget;
  selected: number;
  dimmed: boolean;
  onSelect: (index: number) => void;
  onEdit: (index: number) => void;
}) {
  return (
    <div
      className={`min-h-0 w-[52dvh] shrink-0 overflow-y-auto border-r border-white/10 px-[1.6dvh] py-[1.2dvh] transition-opacity duration-300 ${dimmed ? 'opacity-45' : ''}`}
    >
      {lines.map((line, index) => (
        <LineRow
          key={line.id}
          line={line}
          index={index}
          target={target}
          selected={index === selected}
          onSelect={onSelect}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
}
