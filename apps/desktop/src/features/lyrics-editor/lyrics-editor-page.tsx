import { doesFocusableExist, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import type { Album, Song } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CreateScreen from './create-screen';
import { hasLyrics, isDirty, pronunciationCount } from './draft';
import SecondaryScreen, { NewTranslationScreen } from './secondary-screen';
import StudioScreen from './studio';
import type { DraftView, Screen, ScreenProps } from './types';
import { Chip, type EditorTab, EditorTabs, MenuPopup, Toast } from './ui';
import { useDraft } from './use-draft';
import {
  clampIndex,
  digitOf,
  useEditorGlobalKeys,
  useEditorKeyboardOwner,
  useEditorKeys,
  useEditorShortcuts,
} from './use-editor-keys';
import { initialView } from './use-studio';
import { useSyncPlayer } from './use-sync-player';

interface EditorLocationState {
  song?: Song;
  album?: Album;
}

const TAB_OF: Record<Screen['name'], number> = {
  create: 0,
  studio: 1,
  pronunciation: 2,
  translation: 3,
  newTranslation: 3,
};

/** Full-screen editor of the lyric files of a song. */
export default function LyricsEditorPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { songId = '' } = useParams();
  const location = useLocation();
  const isAdmin = useIsAdmin();
  const state = (location.state ?? null) as EditorLocationState | null;

  const currentSong = useMusicStore((s) => s.currentSong);
  const setPlaybackContext = useMusicStore((s) => s.setPlaybackContext);
  const song = state?.song ?? (currentSong?.id === songId ? currentSong : null);

  const player = useSyncPlayer(songId);
  useEditorKeyboardOwner();

  const { draft, draftRef, status, recovered, saving, update, travel, save, discard } =
    useDraft(songId);
  const loaded = status === 'ready';
  const [screen, setScreen] = useState<Screen | null>(null);
  /** The place of the studio, kept while another tab is on screen */
  const viewRef = useRef<DraftView | null>(null);
  const historyRef = useRef<((direction: 'undo' | 'redo') => void) | null>(null);
  const [confirmIndex, setConfirmIndex] = useState<number | null>(null);
  const navLockedRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Only administrators edit lyrics
  useEffect(() => {
    if (!isAdmin) navigate(-1);
  }, [isAdmin, navigate]);

  // Straight to work: the studio, or a place to paste the text when there are no lyrics
  useEffect(() => {
    if (loaded) setScreen((s) => s ?? { name: hasLyrics(draftRef.current) ? 'studio' : 'create' });
  }, [draftRef, loaded]);

  useEffect(() => {
    if (recovered) notify(t('leRecovered'));
  }, [notify, recovered, t]);

  // The song of the editor plays in the app's player, paused until it is asked to play
  const switchedRef = useRef(false);
  useEffect(() => {
    if (!song) return;
    if (currentSong?.id !== song.id) {
      const album = state?.album ?? useMusicStore.getState().album;
      if (album && !switchedRef.current) {
        switchedRef.current = true;
        setPlaybackContext(song, album, [song]);
      }
    }
  }, [currentSong?.id, song, state?.album, setPlaybackContext]);

  const leave = useCallback(() => {
    void player.pause();
    // Back on the page it came from, not in the player that opening the song brought up
    useMusicStore.getState().setIsExpanded(false);
    useMusicStore.getState().setShowLyrics(false);
    navigate(-1);
    window.setTimeout(() => {
      if (songId && doesFocusableExist(songId)) setFocus(songId);
    }, 250);
  }, [navigate, player, songId]);

  const requestExit = useCallback(() => {
    if (isDirty(draftRef.current)) setConfirmIndex(0);
    else leave();
  }, [draftRef, leave]);

  const doSave = useCallback(async (): Promise<boolean> => {
    const result = await save();
    if (result === 'saved') notify(t('leSaved'));
    else if (result === 'clean') notify(t('leNothingToSave'));
    else if (result === 'empty') notify(t('leNothingLeft'));
    else if (result === 'failed') notify(t('leSaveFailed'));
    return result === 'saved' || result === 'clean';
  }, [notify, save, t]);

  const lockNavigation = useCallback((locked: boolean) => {
    navLockedRef.current = locked;
  }, []);
  const setHistory = useCallback((handler: typeof historyRef.current) => {
    historyRef.current = handler;
  }, []);
  const setStudioView = useCallback((view: DraftView) => {
    viewRef.current = view;
  }, []);
  const toStudio = useCallback(() => setScreen({ name: 'studio' }), []);

  // While loading, Esc leaves
  useEditorKeys((key) => {
    if (key === 'back') leave();
    return true;
  }, !screen);

  const screenOfTab = (tab: number): Screen => {
    if (tab === 2) return { name: 'pronunciation' };
    if (tab !== 3) return { name: 'studio' };
    const [first] = draft.translations;
    return first ? { name: 'translation', language: first.language } : { name: 'newTranslation' };
  };
  const goToTab = (tab: number) => {
    if (!navLockedRef.current) setScreen(screenOfTab(tab));
  };
  const currentTab = screen ? TAB_OF[screen.name] : 0;

  const pronunciations = pronunciationCount(draft.doc);
  const tabs: EditorTab[] = [
    { number: 1, label: t('leTabStudio') },
    {
      number: 2,
      label: t('leTabPronunciation'),
      detail: pronunciations > 0 ? String(pronunciations) : undefined,
    },
    {
      number: 3,
      label: t('leTabTranslations'),
      detail: draft.translations.map((x) => x.language).join(' · ') || undefined,
    },
  ];

  const confirmItems = [
    { id: 'save', label: t('leSaveAndExit') },
    { id: 'discard', label: t('leExitWithoutSaving') },
    { id: 'keep', label: t('leKeepEditing') },
  ];

  const answerConfirm = async (id: string) => {
    setConfirmIndex(null);
    if (id === 'keep') return;
    if (id === 'discard') discard();
    else if (!(await doSave())) return;
    leave();
  };

  // What works from every screen: the tabs by number (and with Tab), and the question on leaving
  useEditorGlobalKeys((key, event) => {
    if (confirmIndex !== null) {
      if (key === 'up' || key === 'down') {
        setConfirmIndex(clampIndex(confirmIndex + (key === 'down' ? 1 : -1), confirmItems.length));
      } else if (key === 'enter') void answerConfirm(confirmItems[confirmIndex].id);
      else if (key === 'back') setConfirmIndex(null);
      return true;
    }
    if (navLockedRef.current || currentTab === 0) return false;

    if (key === 'digit') {
      const digit = digitOf(event);
      if (tabs.some((tab) => tab.number === digit)) goToTab(digit);
      return true;
    }
    if (key === 'tab') {
      const step = event.shiftKey ? tabs.length - 1 : 1;
      goToTab(((currentTab - 1 + step) % tabs.length) + 1);
      return true;
    }
    return false;
  });

  // Ctrl+S saves from anywhere, also while syncing or writing; Ctrl+Z and Ctrl+Y go back and forth
  useEditorShortcuts((shortcut) => {
    if (!loaded || confirmIndex !== null) return;
    if (shortcut === 'save') void doSave();
    else if (historyRef.current) historyRef.current(shortcut);
    else if (!travel(shortcut)) {
      notify(t(shortcut === 'undo' ? 'leNothingToUndo' : 'leNothingToRedo'));
    }
  });

  const common: ScreenProps = { draft, draftRef, update, go: setScreen, player, notify };

  let content: React.ReactNode;
  switch (screen?.name) {
    case 'create':
      content = <CreateScreen {...common} onExit={requestExit} />;
      break;
    case 'pronunciation':
      content = <SecondaryScreen {...common} back={toStudio} kind={{ type: 'pronunciation' }} />;
      break;
    case 'translation':
      content = (
        <SecondaryScreen
          key={screen.language}
          {...common}
          back={toStudio}
          kind={{ type: 'translation', language: screen.language }}
        />
      );
      break;
    case 'newTranslation':
      content = <NewTranslationScreen {...common} back={toStudio} />;
      break;
    case 'studio':
      content = (
        <StudioScreen
          {...common}
          travel={travel}
          startView={viewRef.current ?? initialView(draft.doc)}
          onView={setStudioView}
          onHistory={setHistory}
          lockNavigation={lockNavigation}
          onSave={() => void doSave()}
          onExit={requestExit}
        />
      );
      break;
    default:
      content = (
        <div className="flex h-full items-center justify-center text-[2.4dvh] text-white/60">
          {status === 'error' ? t('leLoadFailed') : t('leLoading')}
        </div>
      );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex flex-col bg-neutral-950 text-white">
      {currentTab > 0 && (
        <div className="flex shrink-0 items-center gap-[3dvh] border-b border-white/10 bg-black/30 px-[3dvh] py-[1.2dvh]">
          <div className="flex min-w-0 flex-1 items-center gap-[1.4dvh]">
            <div className="truncate text-[2.2dvh] font-semibold">{song?.title ?? ''}</div>
            {saving ? (
              <Chip>{t('leSaving')}</Chip>
            ) : (
              isDirty(draft) && <Chip tone="warn">● {t('leUnsavedShort')}</Chip>
            )}
          </div>
          <EditorTabs tabs={tabs} current={currentTab} onSelect={goToTab} />
        </div>
      )}
      <div className="min-h-0 flex-1">{content}</div>
      {confirmIndex !== null && (
        <MenuPopup
          title={t('leConfirmTitle')}
          subtitle={t('leConfirmHelp')}
          items={confirmItems}
          index={confirmIndex}
          onChoose={(item) => void answerConfirm(item.id)}
          onClose={() => setConfirmIndex(null)}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}
