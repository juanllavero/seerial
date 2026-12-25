import { docFromPlainText, parseLrcDoc, renumberLines } from '@seerial/domain';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenProps } from './types';
import { EditorShell } from './ui';
import { useEditorKeys } from './use-editor-keys';

/** The lyrics of a song that has none: paste the text, one line per line. */
export default function CreateScreen({ update, go, onExit }: ScreenProps & { onExit: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(true);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (typing) areaRef.current?.focus();
    else areaRef.current?.blur();
  }, [typing]);

  // Lyrics copied with their times ([00:12.34]…) keep them
  const timed = /^\s*\[\d+:\d+\.\d+\]/m.test(text);
  const doc = timed ? parseLrcDoc(text) : docFromPlainText(text);
  const lineCount = doc.lines.length;

  const accept = () => {
    if (lineCount === 0) return;
    update((d) => ({ ...d, doc: renumberLines(doc), format: 'ttml' }));
    go({ name: 'studio' });
  };

  // Always listening: a click outside the field takes the focus from it
  useEditorKeys((key) => {
    if (key === 'enter') {
      accept();
      return true;
    }
    if (key === 'up') {
      setTyping(true);
      areaRef.current?.focus();
      return true;
    }
    if (key === 'back') {
      onExit();
      return true;
    }
    return false;
  });

  return (
    <EditorShell
      title={t('leCreateTitle')}
      subtitle={t('leCreateHelp')}
      hints={
        typing
          ? [
              { keys: 'Ctrl+Enter', label: t('leKeyCreate', { count: lineCount }) },
              { keys: 'Esc', label: t('leKeyDoneTyping') },
            ]
          : [
              { keys: 'Enter', label: t('leKeyCreate', { count: lineCount }) },
              { keys: '↑', label: t('leKeyKeepTyping') },
              { keys: 'Esc', label: t('leKeyExit') },
            ]
      }
    >
      <div className="min-h-0 flex-1 px-[6dvh] pb-[2dvh]">
        <textarea
          ref={areaRef}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === 'Escape') setTyping(false);
            else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) accept();
          }}
          placeholder={t('leCreatePlaceholder')}
          className="h-full w-full resize-none rounded-[1.6dvh] bg-white/10 p-[2.4dvh] text-[2.4dvh]! leading-snug! outline-2 outline-transparent focus:outline-(--app-color)"
        />
      </div>
    </EditorShell>
  );
}
