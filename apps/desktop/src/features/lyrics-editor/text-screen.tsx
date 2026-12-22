import {
  applyLineEdit,
  applyPronPiecesEditable,
  backgroundText,
  countPronPieces,
  type DocLine,
  formatClock,
  hasPieces,
  isSyllableLine,
  lineEditText,
  lineText,
  pronPiecesToEditable,
  renumberLines,
  toSyllableLine,
} from '@seerial/domain';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenProps } from './types';
import { Chip, EditorShell, useScrollSelected } from './ui';
import { clampIndex, letterOf, useEditorKeys } from './use-editor-keys';

type Field = 'text' | 'pron';

/** The pieces of the transliteration, or its text when it was not cut among the syllables */
const piecesOrText = (line: DocLine) =>
  hasPieces(line) ? pronPiecesToEditable(line) : (line.pronunciation?.text ?? '');

/**
 * Text of the original lyrics. In `split` mode it is the division into syllables: each line shows
 * its symbols cut with slashes and, when it has a transliteration, the piece that goes with each.
 */
export default function TextScreen({
  draft,
  update,
  back,
  notify,
  split = false,
}: ScreenProps & { split?: boolean }) {
  const { t } = useTranslation();
  const lines = draft.doc.lines;
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState<Field | null>(null);
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectedRef = useScrollSelected<HTMLDivElement>(index);
  const line: DocLine | undefined = lines[index];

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

  // The input of another line is a new one: it has to take the focus too
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the line being edited changes
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing, index]);

  const open = (field: Field) => {
    if (!line) return;
    setValue(field === 'pron' ? piecesOrText(line) : lineEditText(line, split));
    setEditing(field);
  };

  const replaceLine = (next: DocLine | null) => {
    update(
      (d) => {
        const copy = d.doc.lines.slice();
        if (next) copy[index] = next;
        else copy.splice(index, 1);
        return { ...d, doc: renumberLines({ ...d.doc, lines: copy }) };
      },
      { original: true },
    );
  };

  /** Accepts the text. With `goNext`, goes on to type the following line (a new one after the last). */
  const commitText = (text: string, goNext = false) => {
    if (!line) return;
    const next = applyLineEdit(line, text, split);
    replaceLine(next);
    if (!next) {
      setIndex(clampIndex(index, lines.length - 1));
      setEditing(null);
      return;
    }
    // Next, the pieces of the transliteration, which depend on the syllables just cut
    if (split && next.pronunciation && isSyllableLine(next)) {
      setValue(piecesOrText(next));
      setEditing('pron');
      return;
    }
    if (goNext && !split) {
      const following = lines[index + 1];
      if (following) {
        setIndex(index + 1);
        setValue(lineEditText(following, split));
      } else insertBelow();
      return;
    }
    setEditing(null);
  };

  const commitPron = (text: string) => {
    if (!line) return;
    const syllables = line.syllables.length;
    if (countPronPieces(text) !== syllables && text.trim()) {
      notify(t('lePiecesMismatch', { pieces: countPronPieces(text), syllables }));
    }
    replaceLine(applyPronPiecesEditable(line, text));
    setEditing(null);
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
    setEditing('text');
  };

  const setVoice = (agent: 'v1' | 'v2') => {
    if (!line || line.agent === agent) return;
    replaceLine({ ...line, agent });
  };

  const deleteLine = () => {
    if (!line) return;
    replaceLine(null);
    setIndex(clampIndex(index, lines.length - 1));
  };

  useEditorKeys((key, event) => {
    if (key === 'up' || key === 'down') {
      setIndex(clampIndex(index + (key === 'down' ? 1 : -1), lines.length));
    } else if (key === 'pageup' || key === 'pagedown') {
      setIndex(clampIndex(index + (key === 'pagedown' ? 8 : -8), lines.length));
    } else if (key === 'home') setIndex(0);
    else if (key === 'end') setIndex(lines.length - 1);
    else if (key === 'enter') open('text');
    else if (key === 'plus') insertBelow();
    else if (key === 'minus' || key === 'delete') deleteLine();
    else if (key === 'left') setVoice('v1');
    else if (key === 'right') setVoice('v2');
    else if (key === 'letter') {
      const letter = letterOf(event);
      if (letter === 'e') open('text');
      else if (letter === 'n') insertBelow();
      else if (letter === 'v' && line) setVoice(line.agent === 'v1' ? 'v2' : 'v1');
    } else if (key === 'back') back();
    return true;
  }, editing === null);

  const cancelEdit = () => {
    setEditing(null);
    // A line that was just added and left empty goes away
    if (line && !lineText(line).trim() && line.background.length === 0) {
      replaceLine(null);
      setIndex(clampIndex(index - 1, lines.length - 1));
    }
  };

  const timeLabel = (l: DocLine) => (l.start === null ? '–' : formatClock(l.start));
  const inputClass =
    'min-w-0 flex-1 rounded-[0.8dvh] bg-black/40 px-[1dvh] py-[0.4dvh] text-[2.4dvh] outline-2 outline-(--app-color)';

  return (
    <EditorShell
      title={split ? t('leSplitTitle') : t('leTextTitle')}
      subtitle={editing === 'pron' ? t('lePiecesHelp') : split ? t('leSplitHelp') : t('leTextHelp')}
      hints={
        editing
          ? [
              { keys: 'Enter', label: t('leKeyAccept') },
              ...(split ? [] : [{ keys: 'Tab', label: t('leKeyNextLine') }]),
              { keys: 'Esc', label: t('leKeyCancel') },
            ]
          : [
              { keys: '↑ ↓', label: t('leKeyMove') },
              { keys: 'Enter', label: t('leKeyEditLine') },
              { keys: 'N', label: t('leKeyAddLine') },
              { keys: 'Supr', label: t('leKeyDeleteLine') },
              { keys: 'V', label: t('leKeyVoice') },
              { keys: 'Ctrl+S', label: t('leKeySave') },
              { keys: 'Tab', label: t('leKeyNextStep') },
              { keys: 'Esc', label: t('leKeyBack') },
            ]
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-[6dvh] pb-[2dvh]">
        <div className="mb-[1.4dvh] rounded-[1.2dvh] bg-(--app-color)/15 px-[2dvh] py-[1dvh] text-[1.7dvh] text-white/80">
          {t('leChorusTip')}
        </div>
        {lines.map((l, i) => {
          const selected = i === index;
          const showPieces = split && !!l.pronunciation?.text;
          return (
            <div
              key={`${l.id}-${i}`}
              ref={selected ? selectedRef : undefined}
              className={`mb-[0.5dvh] rounded-[1.2dvh] px-[2dvh] py-[1.2dvh] ${
                selected ? 'bg-white/16 ring-1 ring-white/30 ring-inset' : 'bg-white/5'
              }`}
            >
              <div className="flex items-center gap-[2dvh]">
                <div className="w-[7dvh] shrink-0 text-[1.7dvh] tabular-nums opacity-55">
                  {timeLabel(l)}
                </div>
                {selected && editing === 'text' ? (
                  <input
                    ref={inputRef}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    onKeyDown={(event) => {
                      event.stopPropagation();
                      if (event.key === 'Enter') commitText(value);
                      else if (event.key === 'Tab' && !event.shiftKey) {
                        event.preventDefault();
                        commitText(value, true);
                      } else if (event.key === 'Escape') cancelEdit();
                    }}
                    className={inputClass}
                  />
                ) : (
                  <div className="min-w-0 flex-1 truncate text-[2.4dvh]">
                    {lineEditText({ ...l, background: [] }, split)}
                  </div>
                )}
                {isSyllableLine(l) && !split && <Chip tone="good">{t('leSyllablesChip')}</Chip>}
                {l.agent === 'v2' && <Chip tone="accent">{t('leVoice2')}</Chip>}
                {split && isSyllableLine(l) && l.pronunciation && !hasPieces(l) && (
                  <Chip tone="warn">{t('leNotAligned')}</Chip>
                )}
              </div>
              {(showPieces || (!split && l.pronunciation?.text)) && (
                <div className="flex items-center gap-[2dvh] pt-[0.4dvh]">
                  <div className="w-[7dvh] shrink-0" />
                  {selected && editing === 'pron' ? (
                    <input
                      ref={inputRef}
                      value={value}
                      onChange={(event) => setValue(event.target.value)}
                      onKeyDown={(event) => {
                        event.stopPropagation();
                        if (event.key === 'Enter') commitPron(value);
                        else if (event.key === 'Escape') setEditing(null);
                      }}
                      className={inputClass}
                    />
                  ) : (
                    <div className="min-w-0 flex-1 truncate text-[1.9dvh] text-white/60">
                      {split && hasPieces(l) ? pronPiecesToEditable(l) : l.pronunciation?.text}
                    </div>
                  )}
                </div>
              )}
              {l.background.length > 0 && (
                <div className="flex items-center gap-[2dvh] pt-[0.4dvh]">
                  <div className="w-[7dvh] shrink-0" />
                  <Chip tone="accent">{t('leChorus')}</Chip>
                  <div className="min-w-0 flex-1 truncate text-[1.9dvh] text-white/70">
                    ({backgroundText(l)})
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </EditorShell>
  );
}
