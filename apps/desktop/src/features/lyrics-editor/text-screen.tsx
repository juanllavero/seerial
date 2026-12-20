import {
  type DocLine,
  editableToSyllables,
  fitLineToSyllables,
  formatClock,
  isSyllableLine,
  lineText,
  renumberLines,
  syllablesToEditable,
  toSyllableLine,
} from '@seerial/domain';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenProps } from './types';
import { Chip, EditorShell, useScrollSelected } from './ui';
import { clampIndex, useEditorKeys } from './use-editor-keys';

/** Text of the original lyrics (and its division into syllables, when `split`). */
export default function TextScreen({
  draft,
  update,
  back,
  split = false,
}: ScreenProps & { split?: boolean }) {
  const { t } = useTranslation();
  const lines = draft.doc.lines;
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectedRef = useScrollSelected<HTMLDivElement>(index);
  const line = lines[index];

  // Entering the syllable view prepares every line: the pieces wait for their times
  const preparedRef = useRef(false);
  useEffect(() => {
    if (!split || preparedRef.current) return;
    preparedRef.current = true;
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
  }, [split, update]);

  const startEditing = () => {
    if (!line) return;
    setValue(split ? syllablesToEditable(line) : lineText(line));
    setEditing(true);
  };

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = (next: string) => {
    const text = next.trim();
    update(
      (d) => {
        const copy = d.doc.lines.slice();
        const old = copy[index];
        if (!old) return d;
        if (!text) {
          copy.splice(index, 1);
        } else if (split) {
          const syllables = editableToSyllables(text, old.syllables);
          copy[index] = fitLineToSyllables({ ...old, text: '', syllables });
        } else if (isSyllableLine(old)) {
          // The text changed: the pieces are cut again, and wait for their times
          copy[index] =
            lineText(old) === text
              ? old
              : toSyllableLine({
                  ...old,
                  text,
                  syllables: [],
                  background: [],
                  start: old.start,
                  end: old.end,
                });
        } else {
          copy[index] = { ...old, text };
        }
        return { ...d, doc: renumberLines({ ...d.doc, lines: copy }) };
      },
      { original: true },
    );
    setEditing(false);
  };

  const insertBelow = () => {
    update(
      (d) => {
        const copy = d.doc.lines.slice();
        const fresh: DocLine = {
          id: '',
          agent: line?.agent ?? 'v1',
          text: ' ',
          syllables: [],
          background: [],
          start: null,
          end: null,
        };
        copy.splice(index + 1, 0, fresh);
        return { ...d, doc: renumberLines({ ...d.doc, lines: copy }) };
      },
      { original: true },
    );
    setIndex(index + 1);
    setValue('');
    setEditing(true);
  };

  useEditorKeys((key) => {
    if (key === 'up' || key === 'down') {
      setIndex(clampIndex(index + (key === 'down' ? 1 : -1), lines.length));
      return true;
    }
    if (key === 'enter') {
      startEditing();
      return true;
    }
    if (key === 'plus') {
      insertBelow();
      return true;
    }
    if (key === 'delete' && line) {
      update(
        (d) => ({
          ...d,
          doc: renumberLines({ ...d.doc, lines: d.doc.lines.filter((_, i) => i !== index) }),
        }),
        { original: true },
      );
      setIndex(clampIndex(index, lines.length - 1));
      return true;
    }
    if (key === 'back') {
      back();
      return true;
    }
    return false;
  }, !editing);

  const timeLabel = (l: DocLine) => (l.start === null ? '–' : formatClock(l.start));

  return (
    <EditorShell
      title={split ? t('leSplitTitle') : t('leTextTitle')}
      subtitle={split ? t('leSplitHelp') : t('leTextHelp')}
      hints={
        editing
          ? [
              { keys: 'Enter', label: t('leKeyAccept') },
              { keys: 'Esc', label: t('leKeyCancel') },
            ]
          : [
              { keys: '↑ ↓', label: t('leKeyMove') },
              { keys: 'Enter', label: t('leKeyEditLine') },
              { keys: '+', label: t('leKeyAddLine') },
              { keys: 'Del', label: t('leKeyDeleteLine') },
              { keys: 'Esc', label: t('leKeyBack') },
            ]
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-[6dvh] pb-[2dvh]">
        {lines.map((l, i) => {
          const selected = i === index;
          return (
            <div
              key={l.id + i}
              ref={selected ? selectedRef : undefined}
              className={`mb-[0.5dvh] flex items-center gap-[2dvh] rounded-[1.2dvh] px-[2dvh] py-[1.2dvh] ${
                selected ? 'bg-white/16 text-white ring-1 ring-white/30 ring-inset' : 'bg-white/5'
              }`}
            >
              <div className="w-[7dvh] shrink-0 text-[1.7dvh] tabular-nums opacity-55">
                {timeLabel(l)}
              </div>
              {selected && editing ? (
                <input
                  ref={inputRef}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.key === 'Enter') commit(value);
                    else if (event.key === 'Escape') {
                      setEditing(false);
                      // A line that was just added and left empty goes away
                      if (!lineText(l).trim()) commit('');
                    }
                  }}
                  className="min-w-0 flex-1 rounded-[0.8dvh] bg-black/40 px-[1dvh] py-[0.4dvh] text-[2.4dvh] outline-2 outline-(--app-color)"
                />
              ) : (
                <div className="min-w-0 flex-1 truncate text-[2.4dvh]">
                  {split ? syllablesToEditable(l) : lineText(l)}
                </div>
              )}
              {isSyllableLine(l) && !split && <Chip tone="good">{t('leSyllablesChip')}</Chip>}
              {l.agent === 'v2' && <Chip>2</Chip>}
            </div>
          );
        })}
      </div>
    </EditorShell>
  );
}
