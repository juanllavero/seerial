import { docFromPlainText } from '@seerial/domain';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScreenProps } from './types';
import { EditorShell } from './ui';
import { useEditorKeys } from './use-editor-keys';

/** The lyrics of a song that has none: paste the text, one line per line. */
export default function CreateScreen({ update, back, go }: ScreenProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(true);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (typing) areaRef.current?.focus();
    else areaRef.current?.blur();
  }, [typing]);

  const lineCount = text.split(/\r?\n/).filter((l) => l.trim()).length;

  const accept = () => {
    if (lineCount === 0) return;
    update((d) => ({ ...d, doc: docFromPlainText(text), format: 'ttml', originalDirty: true }), {
      original: true,
    });
    go({ name: 'overview' });
  };

  useEditorKeys((key) => {
    if (key === 'enter') {
      accept();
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
              { keys: 'Esc', label: t('leKeyBack') },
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
          className="h-full w-full resize-none rounded-[1.6dvh] bg-white/10 p-[2.4dvh] text-[2.4dvh] leading-snug outline-2 outline-transparent focus:outline-(--app-color)"
        />
      </div>
    </EditorShell>
  );
}
