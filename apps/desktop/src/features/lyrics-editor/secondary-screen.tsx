import {
  EMPTY_TRANSLATION_PLACEHOLDER,
  formatClock,
  lineText,
  setLinePronunciation,
  translatableLines,
} from '@seerial/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { hasJapanese, romanizeLyricLine } from '@/shared/utils/romanize';
import { languageName } from './language-names';
import type { ScreenProps } from './types';
import { EditorShell, Press, useScrollSelected } from './ui';
import { clampIndex, letterOf, useEditorKeys } from './use-editor-keys';

type Kind = { type: 'pronunciation' } | { type: 'translation'; language: string };

/**
 * Pronunciation or translation: the lines of the original, each with a text below it. Typing a
 * line and pressing Enter moves on to the next one.
 */
export default function SecondaryScreen({
  draft,
  update,
  back,
  go,
  notify,
  player,
  kind,
}: ScreenProps & { back: () => void; kind: Kind }) {
  const { t, i18n } = useTranslation();
  const lines = useMemo(() => translatableLines(draft.doc), [draft.doc]);
  const hasAuto = kind.type === 'pronunciation' && lines.some((l) => hasJapanese(lineText(l)));
  // Row 0 is the automatic romanization when it applies
  const offset = hasAuto ? 1 : 0;
  const [index, setIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectedRef = useScrollSelected<HTMLDivElement>(index);

  const translation =
    kind.type === 'translation'
      ? draft.translations.find((x) => x.language === kind.language)
      : undefined;

  const textOf = (i: number): string => {
    if (kind.type === 'pronunciation') return lines[i]?.pronunciation?.text ?? '';
    const text = translation?.texts[i] ?? '';
    return text === EMPTY_TRANSLATION_PLACEHOLDER ? '' : text;
  };

  const setText = (i: number, text: string, merge?: string) => {
    const clean = text.trim();
    if (kind.type === 'pronunciation') {
      update(
        (d) => {
          const target = translatableLines(d.doc)[i];
          if (!target) return d;
          // The text is cut among the syllables of the line, if it has them
          const lines = d.doc.lines.map((l) => (l === target ? setLinePronunciation(l, clean) : l));
          return { ...d, doc: { ...d.doc, lines } };
        },
        { merge },
      );
    } else {
      update((d) => ({
        ...d,
        translations: d.translations.map((x) => {
          if (x.language !== kind.language) return x;
          const texts = lines.map((_, k) => x.texts[k] ?? '');
          texts[i] = clean;
          return { ...x, texts, dirty: true };
        }),
      }));
    }
  };

  const rowIndex = index - offset;

  useEffect(() => () => void player.pause(), [player.pause]);

  /** Hears the selected line, to write what it says */
  const listen = () => {
    if (player.isPlaying) void player.pause();
    else void player.play(Math.max(0, (lines[rowIndex]?.start ?? player.now()) - 0.4));
  };

  const removeTranslation = () => {
    if (kind.type !== 'translation') return;
    if (!confirmRemove) {
      setConfirmRemove(true);
      notify(t('leConfirmDeleteTranslation'));
      return;
    }
    update((d) => ({
      ...d,
      translations: d.translations.filter((x) => x.language !== kind.language),
    }));
    notify(t('leTranslationDeleted'));
    back();
  };

  // The input of the next line is a new one: it has to take the focus again
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the line being edited changes
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing, index]);

  const startEditing = (i: number) => {
    setValue(textOf(i));
    setEditing(true);
  };

  const romanizeAll = async () => {
    setBusy(true);
    try {
      let done = 0;
      for (let i = 0; i < lines.length; i++) {
        const original = lineText(lines[i]);
        if (!hasJapanese(original) || textOf(i)) continue;
        setText(i, await romanizeLyricLine(original), 'romanize');
        done++;
      }
      notify(t('leRomanized', { count: done }));
    } catch {
      notify(t('leRomanizeFailed'));
    } finally {
      setBusy(false);
    }
  };

  useEditorKeys((key, event) => {
    const total = lines.length + offset;
    const letter = key === 'letter' ? letterOf(event) : '';
    if (letter === 'x') {
      removeTranslation();
      return true;
    }
    setConfirmRemove(false);
    if (key === 'space') {
      if (!event.repeat) listen();
      return true;
    }
    if (key === 'up' || key === 'down') {
      setIndex(clampIndex(index + (key === 'down' ? 1 : -1), total));
      return true;
    }
    if (key === 'pageup' || key === 'pagedown') {
      setIndex(clampIndex(index + (key === 'pagedown' ? 8 : -8), total));
      return true;
    }
    if (key === 'home' || key === 'end') {
      setIndex(key === 'home' ? 0 : total - 1);
      return true;
    }
    if (key === 'enter' || letter === 'e') {
      if (rowIndex < 0) void romanizeAll();
      else startEditing(rowIndex);
      return true;
    }
    if ((key === 'minus' || key === 'delete') && rowIndex >= 0) {
      setText(rowIndex, '');
      return true;
    }
    // The translations of the song, one after the other
    if ((key === 'left' || key === 'right') && kind.type === 'translation') {
      const languages = draft.translations.map((x) => x.language);
      const at = languages.indexOf(kind.language) + (key === 'right' ? 1 : -1);
      if (at >= 0 && at < languages.length) go({ name: 'translation', language: languages[at] });
      else if (at >= languages.length) go({ name: 'newTranslation' });
      return true;
    }
    if (key === 'back') {
      back();
      return true;
    }
    return false;
  }, !editing && !busy);

  /** Accepts the text. The selection moves to the next line, but it is not opened: Enter again. */
  const finishEdit = (goNext = false) => {
    setText(rowIndex, value);
    if (rowIndex < lines.length - 1) {
      setIndex(index + 1);
      // Tab keeps typing: the next line opens with its own text
      if (goNext) {
        setValue(textOf(rowIndex + 1));
        return;
      }
    }
    setEditing(false);
  };

  const title =
    kind.type === 'pronunciation'
      ? t('lePronunciationTitle')
      : t('leTranslationTitle', { language: languageName(kind.language, i18n.language) });

  return (
    <EditorShell
      title={title}
      subtitle={kind.type === 'pronunciation' ? t('lePronunciationHelp') : t('leTranslationHelp')}
      hints={
        editing
          ? [
              { keys: 'Enter', label: t('leKeyAccept') },
              { keys: 'Tab', label: t('leKeyNextLine') },
              { keys: 'Esc', label: t('leKeyCancel') },
            ]
          : [
              { keys: '↑ ↓', label: t('leKeyMove') },
              { keys: 'Enter', label: t('leKeyWrite') },
              { keys: 'Space', label: t('leKeyListen') },
              { keys: t('leDelKey'), label: t('leKeyClear') },
              ...(kind.type === 'translation'
                ? [
                    { keys: '← →', label: t('leKeyOtherTranslation') },
                    { keys: 'X', label: t('leKeyDeleteTranslation') },
                  ]
                : []),
              { keys: 'Ctrl+Z', label: t('leKeyUndo') },
              { keys: 'Ctrl+S', label: t('leKeySave') },
              { keys: 'Esc', label: t('leKeyBack') },
            ]
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-[6dvh] pb-[2dvh]">
        {hasAuto && (
          <div
            ref={index === 0 ? selectedRef : undefined}
            className={`mb-[1.2dvh] rounded-[1.2dvh] px-[2dvh] py-[1.4dvh] text-[2.2dvh] font-medium ${
              index === 0 ? 'bg-white/16 text-white ring-1 ring-white/30 ring-inset' : 'bg-white/5'
            }`}
          >
            {busy ? t('leRomanizing') : t('leAutoRomaji')}
            <div
              className={`text-[1.6dvh] font-normal ${index === 0 ? 'text-white/70' : 'text-white/50'}`}
            >
              {t('leAutoRomajiDetail')}
            </div>
          </div>
        )}
        {lines.map((line, i) => {
          const selected = i === rowIndex;
          const text = textOf(i);
          return (
            <div
              key={line.id}
              ref={selected ? selectedRef : undefined}
              className={`mb-[0.5dvh] rounded-[1.2dvh] px-[2dvh] py-[1.1dvh] ${
                selected ? 'bg-white/16 text-white ring-1 ring-white/30 ring-inset' : 'bg-white/5'
              }`}
            >
              <Press
                onPress={() => !editing && setIndex(i + offset)}
                className="flex w-full items-baseline gap-[2dvh]"
              >
                <div className="w-[7dvh] shrink-0 text-[1.6dvh] tabular-nums opacity-50">
                  {line.start === null ? '–' : formatClock(line.start)}
                </div>
                <div className="min-w-0 flex-1 truncate text-[2.1dvh] opacity-80">
                  {lineText(line)}
                </div>
              </Press>
              <div className="pl-[9dvh]">
                {selected && editing ? (
                  <input
                    ref={inputRef}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    onKeyDown={(event) => {
                      event.stopPropagation();
                      if (event.key === 'Enter') finishEdit();
                      else if (event.key === 'Tab' && !event.shiftKey) {
                        event.preventDefault();
                        finishEdit(true);
                      } else if (event.key === 'Escape') setEditing(false);
                    }}
                    className="mt-[0.4dvh] w-full rounded-[0.8dvh] bg-black/40 px-[1dvh] py-[0.4dvh] text-[2.3dvh]! outline-2 outline-(--app-color)"
                  />
                ) : (
                  <div
                    className={`min-h-[3dvh] truncate text-[2.3dvh] ${
                      text
                        ? selected
                          ? 'text-white'
                          : 'text-white'
                        : selected
                          ? 'text-white/40'
                          : 'text-white/25'
                    }`}
                  >
                    {text || t('leEmptyLine')}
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

export function NewTranslationScreen({
  draft,
  update,
  back,
  go,
}: ScreenProps & { back: () => void }) {
  const { t, i18n } = useTranslation();
  const [code, setCode] = useState(() => i18n.language.split('-')[0]);
  const [typing, setTyping] = useState(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typing) inputRef.current?.focus();
    else inputRef.current?.blur();
  }, [typing]);

  const clean = code.trim();
  const valid = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(clean);
  const exists = draft.translations.some((x) => x.language.toLowerCase() === clean.toLowerCase());
  const lineCount = translatableLines(draft.doc).length;

  const create = () => {
    if (!valid) return;
    if (!exists) {
      update((d) => ({
        ...d,
        translations: [
          ...d.translations,
          { language: clean, texts: Array.from({ length: lineCount }, () => ''), dirty: true },
        ],
      }));
    }
    go({ name: 'translation', language: clean });
  };

  useEditorKeys((key) => {
    if (key === 'enter') {
      create();
      return true;
    }
    if (key === 'up') {
      setTyping(true);
      return true;
    }
    if (key === 'back') {
      back();
      return true;
    }
    return false;
  }, !typing);

  return (
    <EditorShell
      title={t('leNewTranslationTitle')}
      subtitle={t('leNewTranslationHelp')}
      hints={
        typing
          ? [
              { keys: 'Enter', label: t('leKeyAccept') },
              { keys: 'Esc', label: t('leKeyBack') },
            ]
          : [
              { keys: 'Enter', label: t('leKeyContinue') },
              { keys: '↑', label: t('leKeyEdit') },
              { keys: 'Esc', label: t('leKeyBack') },
            ]
      }
    >
      <div className="px-[6dvh]">
        <input
          ref={inputRef}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === 'Enter') {
              if (valid) create();
            } else if (event.key === 'Escape') back();
          }}
          className="w-[40dvh] rounded-[1.2dvh] bg-white/10 px-[2dvh] py-[1.4dvh] text-[3dvh]! outline-2 outline-(--app-color)"
          placeholder="es"
        />
        <div className="mt-[1.4dvh] text-[2dvh] text-white/60">
          {valid
            ? exists
              ? t('leLanguageExists', { language: languageName(clean, i18n.language) })
              : languageName(clean, i18n.language)
            : t('leLanguageInvalid')}
        </div>
      </div>
    </EditorShell>
  );
}
