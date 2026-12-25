import {
  fetchSubtitleFileContent,
  fetchSubtitleFiles,
  type SubtitleTarget,
  saveSubtitleFile,
} from '@seerial/api';
import {
  countUnsyncedCues,
  cuesFromSrt,
  cuesFromText,
  cuesToSrt,
  type EditCue,
  parseSrt,
  type SubtitleFile,
  serializeSrt,
} from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { languageName } from '@/features/lyrics-editor/language-names';
import { EditorShell, Press, Toast } from '@/features/lyrics-editor/ui';
import {
  clampIndex,
  useEditorKeyboardOwner,
  useEditorKeys,
} from '@/features/lyrics-editor/use-editor-keys';
import {
  readWorkingCopy,
  removeWorkingCopy,
  writeWorkingCopy,
} from '@/features/lyrics-editor/working-copy';
import { useAppSettingsMpv } from '@/features/video-player/hooks/use-app-settings-mpv';
import { leavePlayer } from '@/shared/transitions/screen-cover';
import { useSubtitleVideo } from './use-subtitle-video';
import Workbench from './workbench';

type Stage =
  | { name: 'loading' }
  | { name: 'start'; files: (SubtitleFile & { lines: number })[] }
  | { name: 'new' }
  | { name: 'paste'; suffix: string }
  | { name: 'work'; suffix: string; cues: EditCue[] };

const SUFFIX_RE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,30}[A-Za-z0-9])?$/;
const cuesKey = (cues: EditCue[]) => JSON.stringify(cues);
const copyKey = (filePath: string, suffix: string) => `subtitles:${filePath}:${suffix}`;

/** Editor of the SRT subtitles of a video, over the video. */
export default function SubtitleEditorPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const [params] = useSearchParams();
  const filePath = params.get('path') ?? '';
  const title = params.get('title') ?? filePath.split(/[\\/]/).pop() ?? '';
  const collectionId = params.get('collectionId') ?? undefined;
  const albumId = params.get('albumId') ?? undefined;
  const playlistId = params.get('playlistId') ?? undefined;
  const videoId = params.get('videoId') ?? undefined;

  const target = useMemo<SubtitleTarget>(
    () => ({ filePath, collectionId, albumId, playlistId, videoId }),
    [filePath, collectionId, albumId, playlistId, videoId],
  );

  const reapplySettings = useAppSettingsMpv();
  const video = useSubtitleVideo(target, reapplySettings);
  useEditorKeyboardOwner();

  const [stage, setStage] = useState<Stage>({ name: 'loading' });
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const savedKeyRef = useRef('');
  /** What the file has, and what was in the editor when it was written */
  const fileRef = useRef<{ content: string; cues: EditCue[] }>({ content: '', cues: [] });

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const leave = useCallback(async () => {
    await video.close();
    await leavePlayer(() => navigate(-1));
  }, [navigate, video.close]);

  // Only administrators edit subtitles
  useEffect(() => {
    if (!isAdmin) void leave();
  }, [isAdmin, leave]);

  const openFile = useCallback(
    async (suffix: string) => {
      try {
        const content = await fetchSubtitleFileContent(target, suffix);
        const saved = cuesFromSrt(parseSrt(content));
        // The lines that had no time yet, and the changes that were not saved
        const copy = readWorkingCopy<EditCue[]>(copyKey(filePath, suffix), content);
        const cues = copy?.data ?? saved;
        fileRef.current = { content, cues: copy && !copy.unsaved ? copy.data : saved };
        savedKeyRef.current = cuesKey(fileRef.current.cues);
        if (copy?.unsaved) notify(t('seRecovered'));
        setStage({ name: 'work', suffix, cues });
      } catch {
        notify(t('seLoadFailed'));
      }
    },
    [filePath, notify, t, target],
  );

  const loadFiles = useCallback(
    async (autoOpen: boolean) => {
      try {
        const files = await fetchSubtitleFiles(target);
        if (files.length === 0) {
          setStage({ name: 'new' });
        } else if (files.length === 1 && autoOpen) {
          await openFile(files[0].suffix);
        } else {
          const withCounts = await Promise.all(
            files.map(async (file) => ({
              ...file,
              lines: parseSrt(await fetchSubtitleFileContent(target, file.suffix).catch(() => ''))
                .length,
            })),
          );
          setStage({ name: 'start', files: withCounts });
        }
      } catch {
        setError(true);
      }
    },
    [openFile, target],
  );

  useEffect(() => {
    if (filePath) void loadFiles(true);
  }, [filePath, loadFiles]);

  const save = useCallback(
    async (suffix: string, cues: EditCue[]): Promise<boolean> => {
      try {
        const { cues: srt, unsynced } = cuesToSrt(cues);
        const content = serializeSrt(srt);
        await saveSubtitleFile(target, suffix, content);
        savedKeyRef.current = cuesKey(cues);
        fileRef.current = { content, cues };
        // The file cannot say which lines have no time: the copy of the device does
        if (unsynced > 0) writeWorkingCopy(copyKey(filePath, suffix), content, false, cues);
        else removeWorkingCopy(copyKey(filePath, suffix));
        if (unsynced > 0) notify(t('seSavedUnsynced', { count: unsynced }));
        return true;
      } catch {
        return false;
      }
    },
    [filePath, notify, t, target],
  );

  /** Keeps the work in progress on the device, so closing the app does not lose it */
  const keep = useCallback(
    (suffix: string, cues: EditCue[]) => {
      const key = copyKey(filePath, suffix);
      const unsaved = cuesKey(cues) !== savedKeyRef.current;
      if (unsaved || countUnsyncedCues(cues) > 0) {
        writeWorkingCopy(key, fileRef.current.content, unsaved, cues);
      } else removeWorkingCopy(key);
    },
    [filePath],
  );

  let content: React.ReactNode;
  if (error) {
    content = <Message text={t('seLoadFailed')} onBack={() => void leave()} />;
  } else if (stage.name === 'loading') {
    content = <Message text={t('seLoading')} onBack={() => void leave()} />;
  } else if (stage.name === 'start') {
    content = (
      <StartScreen
        files={stage.files}
        title={title}
        appLanguage={i18n.language}
        onOpen={(suffix) => void openFile(suffix)}
        onNew={() => setStage({ name: 'new' })}
        onBack={() => void leave()}
      />
    );
  } else if (stage.name === 'new') {
    content = (
      <NewFileScreen
        defaultSuffix={i18n.language.split('-')[0]}
        title={title}
        onAccept={async (suffix) => {
          const existing = await fetchSubtitleFiles(target).catch(() => [] as SubtitleFile[]);
          if (existing.some((f) => f.suffix.toLowerCase() === suffix.toLowerCase())) {
            await openFile(
              existing.find((f) => f.suffix.toLowerCase() === suffix.toLowerCase())?.suffix ??
                suffix,
            );
          } else {
            // Subtitles that were started another day and never got to be saved
            const copy = readWorkingCopy<EditCue[]>(copyKey(filePath, suffix), '');
            if (copy?.data.length) {
              savedKeyRef.current = '';
              fileRef.current = { content: '', cues: [] };
              notify(t('seRecovered'));
              setStage({ name: 'work', suffix, cues: copy.data });
            } else setStage({ name: 'paste', suffix });
          }
        }}
        onBack={async () => {
          // Without files there is no list to go back to: it would come straight back here
          const files = await fetchSubtitleFiles(target).catch(() => null);
          if (files?.length === 0) await leave();
          else await loadFiles(false);
        }}
      />
    );
  } else if (stage.name === 'paste') {
    content = (
      <PasteScreen
        suffix={stage.suffix}
        onAccept={(text) => {
          savedKeyRef.current = '';
          fileRef.current = { content: '', cues: [] };
          setStage({ name: 'work', suffix: stage.suffix, cues: cuesFromText(text) });
        }}
        onBack={() => setStage({ name: 'new' })}
      />
    );
  } else {
    const { suffix, cues } = stage;
    content = (
      <Workbench
        key={suffix}
        title={title}
        suffix={suffix}
        initialCues={cues}
        video={video}
        isDirty={(current) => cuesKey(current) !== savedKeyRef.current}
        onSave={(current) => save(suffix, current)}
        onKeep={(current) => keep(suffix, current)}
        onDiscard={() => keep(suffix, fileRef.current.cues)}
        onChangeFile={() => void loadFiles(false)}
        onExit={() => void leave()}
        notify={notify}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[1000]">
      {content}
      <Toast message={toast} />
    </div>
  );
}

function Message({ text, onBack }: { text: string; onBack: () => void }) {
  useEditorKeys((key) => {
    if (key === 'back') onBack();
    return true;
  });
  return (
    <div className="flex h-full items-center justify-center bg-black/60 text-[2.6dvh] text-white/80">
      {text}
    </div>
  );
}

/** A dark panel over the video, for the steps before the editor */
function Panel({ children }: { children: React.ReactNode }) {
  return <div className="h-full bg-black/80 text-white backdrop-blur-md">{children}</div>;
}

function StartScreen({
  files,
  title,
  appLanguage,
  onOpen,
  onNew,
  onBack,
}: {
  files: (SubtitleFile & { lines: number })[];
  title: string;
  appLanguage: string;
  onOpen: (suffix: string) => void;
  onNew: () => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const total = files.length + 1;

  useEditorKeys((key) => {
    if (key === 'up' || key === 'down')
      setIndex(clampIndex(index + (key === 'down' ? 1 : -1), total));
    else if (key === 'enter') {
      if (index < files.length) onOpen(files[index].suffix);
      else onNew();
    } else if (key === 'back') onBack();
    return true;
  });

  const rowClass = (selected: boolean) =>
    `mb-[0.6dvh] rounded-[1.4dvh] px-[2.4dvh] py-[1.5dvh] ${
      selected ? 'bg-white/16 text-white ring-1 ring-white/30 ring-inset' : 'bg-white/5 text-white'
    }`;

  return (
    <Panel>
      <EditorShell
        title={t('seStartTitle')}
        subtitle={title}
        hints={[
          { keys: '↑ ↓', label: t('seKeyMove') },
          { keys: 'Enter', label: t('seKeyChoose') },
          { keys: 'Esc', label: t('seKeyExit') },
        ]}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-[6dvh]">
          {files.map((file, i) => {
            const language = languageName(file.suffix.split('.')[0], appLanguage);
            return (
              <Press
                key={file.suffix}
                onPress={() => onOpen(file.suffix)}
                className={`block w-full ${rowClass(i === index)}`}
              >
                <div className="text-[2.3dvh] font-medium">
                  {file.suffix ? `${language} (${file.suffix})` : t('seNoLanguage')}
                </div>
                <div className="text-[1.7dvh] text-white/60">
                  {t('seLineCount', { count: file.lines })} · {file.fileName}
                </div>
              </Press>
            );
          })}
          <Press onPress={onNew} className={`block w-full ${rowClass(index === files.length)}`}>
            <div className="text-[2.3dvh] font-medium">{t('seNewFile')}</div>
            <div className="text-[1.7dvh] text-white/60">{t('seNewFileDetail')}</div>
          </Press>
        </div>
      </EditorShell>
    </Panel>
  );
}

function NewFileScreen({
  defaultSuffix,
  title,
  onAccept,
  onBack,
}: {
  defaultSuffix: string;
  title: string;
  onAccept: (suffix: string) => void | Promise<void>;
  onBack: () => void | Promise<void>;
}) {
  const { t, i18n } = useTranslation();
  const [value, setValue] = useState(defaultSuffix);
  const [typing, setTyping] = useState(true);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const clean = value.trim();
  const valid = SUFFIX_RE.test(clean) && !clean.includes('..');

  useEffect(() => {
    if (typing) inputRef.current?.focus();
    else inputRef.current?.blur();
  }, [typing]);

  // Always listening: a click outside the field takes the focus from it
  useEditorKeys((key) => {
    if (key === 'enter' && valid) void onAccept(clean);
    else if (key === 'up') {
      setTyping(true);
      inputRef.current?.focus();
    } else if (key === 'back') void onBack();
    return true;
  });

  return (
    <Panel>
      <EditorShell
        title={t('seNewFileTitle')}
        subtitle={title}
        hints={
          typing
            ? [
                { keys: 'Enter', label: t('seKeyAccept') },
                { keys: 'Esc', label: t('seKeyBack') },
              ]
            : [
                { keys: 'Enter', label: t('seKeyContinue') },
                { keys: '↑', label: t('seKeyEdit') },
                { keys: 'Esc', label: t('seKeyBack') },
              ]
        }
      >
        <div className="px-[6dvh]">
          <div className="mb-[1.6dvh] text-[2dvh] text-white/65">{t('seNewFileHelp')}</div>
          <input
            ref={inputRef}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === 'Enter') {
                if (valid) void onAccept(clean);
              } else if (event.key === 'Escape') void onBack();
            }}
            className="w-[40dvh] rounded-[1.2dvh] bg-white/10 px-[2dvh] py-[1.4dvh] text-[3dvh]! outline-2 outline-(--app-color)"
            placeholder="es"
          />
          <div className="mt-[1.4dvh] text-[2dvh] text-white/60">
            {valid ? languageName(clean.split('.')[0], i18n.language) : t('seLanguageInvalid')}
          </div>
        </div>
      </EditorShell>
    </Panel>
  );
}

function PasteScreen({
  suffix,
  onAccept,
  onBack,
}: {
  suffix: string;
  onAccept: (text: string) => void;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(true);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const count = cuesFromText(text).length;

  useEffect(() => {
    if (typing) areaRef.current?.focus();
    else areaRef.current?.blur();
  }, [typing]);

  // Always listening: a click outside the field takes the focus from it
  useEditorKeys((key) => {
    if (key === 'enter' && count > 0) onAccept(text);
    else if (key === 'up') {
      setTyping(true);
      areaRef.current?.focus();
    } else if (key === 'back') onBack();
    return true;
  });

  return (
    <Panel>
      <EditorShell
        title={t('sePasteTitle', { suffix: suffix.toUpperCase() })}
        subtitle={t('sePasteHelp')}
        hints={
          typing
            ? [
                { keys: 'Ctrl+Enter', label: t('seKeyCreate', { count }) },
                { keys: 'Esc', label: t('seKeyDoneTyping') },
              ]
            : [
                { keys: 'Enter', label: t('seKeyCreate', { count }) },
                { keys: '↑', label: t('seKeyKeepTyping') },
                { keys: 'Esc', label: t('seKeyBack') },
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
              else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && count > 0) {
                onAccept(text);
              }
            }}
            placeholder={t('sePastePlaceholder')}
            className="h-full w-full resize-none rounded-[1.6dvh] bg-white/10 p-[2.4dvh] text-[2.4dvh]! leading-snug! outline-2 outline-transparent focus:outline-(--app-color)"
          />
        </div>
      </EditorShell>
    </Panel>
  );
}
