import { doesFocusableExist, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useDeleteLyricFile, useSaveLyricFile } from '@seerial/api';
import type { Album, Song } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CreateScreen from './create-screen';
import { type Draft, emptyDraft, hasLyrics, isDirty, loadDraft, saveDraft } from './draft';
import OverviewScreen from './overview-screen';
import ReviewScreen from './review-screen';
import SecondaryScreen, { NewTranslationScreen } from './secondary-screen';
import StepBar from './step-bar';
import { stepNumberOf, stepsFor } from './steps';
import SyncScreen from './sync-screen';
import TextScreen from './text-screen';
import type { Screen, ScreenProps } from './types';
import { ChoicePopup, Toast } from './ui';
import {
  digitOf,
  useEditorGlobalKeys,
  useEditorKeyboardOwner,
  useEditorKeys,
  useEditorShortcuts,
} from './use-editor-keys';
import { useSyncPlayer } from './use-sync-player';

interface EditorLocationState {
  song?: Song;
  album?: Album;
}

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

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [screen, setScreen] = useState<Screen>({ name: 'overview' });
  const [cursorId, setCursorId] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmIndex, setConfirmIndex] = useState<number | null>(null);
  const navLockedRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const save = useSaveLyricFile(songId);
  const remove = useDeleteLyricFile(songId);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const update = useCallback<ScreenProps['update']>((change, options) => {
    setDraft((previous) => {
      const next = change(previous);
      return options?.original ? { ...next, originalDirty: true } : next;
    });
  }, []);

  // Only administrators edit lyrics
  useEffect(() => {
    if (!isAdmin) navigate(-1);
  }, [isAdmin, navigate]);

  useEffect(() => {
    let cancelled = false;
    loadDraft(songId)
      .then((value) => {
        if (cancelled) return;
        setDraft(value);
        setLoaded(true);
      })
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [songId]);

  // The song of the editor plays in the app's player, paused until the sync starts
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
    if (isDirty(draft)) setConfirmIndex(0);
    else leave();
  }, [draft, leave]);

  const doSave = useCallback(async (): Promise<boolean> => {
    if (saving) return false;
    if (!isDirty(draft)) return true;
    setSaving(true);
    try {
      await saveDraft(
        draft,
        (ref) => save.mutateAsync(ref),
        (ref) => remove.mutateAsync(ref),
      );
      setDraft(await loadDraft(songId));
      notify(t('leSaved'));
      return true;
    } catch {
      notify(t('leSaveFailed'));
      return false;
    } finally {
      setSaving(false);
    }
  }, [draft, notify, remove, save, saving, songId, t]);

  const go = useCallback((next: Screen) => setScreen(next), []);
  const lockNavigation = useCallback((locked: boolean) => {
    navLockedRef.current = locked;
  }, []);
  const back = useCallback(() => setScreen({ name: 'overview' }), []);

  // While loading, Esc leaves
  useEditorKeys((key) => {
    if (key === 'back') leave();
    return true;
  }, !loaded);

  const steps = stepsFor(draft);
  const currentStep = stepNumberOf(screen);

  const confirmItems = [
    { id: 'save', label: t('leSaveAndExit') },
    { id: 'discard', label: t('leExitWithoutSaving') },
    { id: 'keep', label: t('leKeepEditing') },
  ];

  const answerConfirm = async (id: string) => {
    setConfirmIndex(null);
    if (id === 'keep') return;
    if (id === 'save' && !(await doSave())) return;
    leave();
  };

  // What works from every screen: the steps by number (and with Tab), and the question on leaving
  useEditorGlobalKeys((key, event) => {
    if (confirmIndex !== null) {
      if (key === 'up' || key === 'down') {
        setConfirmIndex(
          Math.max(0, Math.min(confirmItems.length - 1, confirmIndex + (key === 'down' ? 1 : -1))),
        );
      } else if (key === 'enter') void answerConfirm(confirmItems[confirmIndex].id);
      else if (key === 'back') setConfirmIndex(null);
      return true;
    }
    if (!loaded || navLockedRef.current || currentStep === null) return false;

    if (key === 'digit') {
      const target = steps.find((step) => step.number === digitOf(event));
      if (!target) return true;
      // No lyrics, nothing to work on but the summary
      if (target.number > 0 && !hasLyrics(draft)) return true;
      setScreen(target.screen);
      return true;
    }
    if (key === 'tab' && hasLyrics(draft)) {
      const at = steps.findIndex((step) => step.number === currentStep);
      const target = steps[Math.max(0, Math.min(steps.length - 1, at + (event.shiftKey ? -1 : 1)))];
      if (target) setScreen(target.screen);
      return true;
    }
    return false;
  });

  // Ctrl+S saves from anywhere
  useEditorShortcuts((shortcut) => {
    if (shortcut !== 'save' || !loaded) return;
    if (isDirty(draft)) void doSave();
    else notify(t('leNothingToSave'));
  });

  const common: ScreenProps = {
    lockNavigation,
    draft,
    update,
    go,
    back,
    player,
    songTitle: song?.title ?? '',
    notify,
    save: doSave,
  };

  let content: React.ReactNode;
  if (loaded) {
    switch (screen.name) {
      case 'create':
        content = <CreateScreen {...common} />;
        break;
      case 'text':
        content = (
          <TextScreen key={screen.split ? 'split' : 'text'} {...common} split={screen.split} />
        );
        break;
      case 'pronunciation':
        content = <SecondaryScreen {...common} kind={{ type: 'pronunciation' }} />;
        break;
      case 'translation':
        content = (
          <SecondaryScreen
            key={screen.language}
            {...common}
            kind={{ type: 'translation', language: screen.language }}
          />
        );
        break;
      case 'newTranslation':
        content = <NewTranslationScreen {...common} />;
        break;
      case 'sync':
        content = <SyncScreen key={screen.level} {...common} level={screen.level} />;
        break;
      case 'review':
        content = <ReviewScreen {...common} />;
        break;
      default:
        content = (
          <OverviewScreen
            {...common}
            onSave={() => {
              if (isDirty(draft)) void doSave();
              else notify(t('leNothingToSave'));
            }}
            onExit={requestExit}
            saving={saving}
            cursorId={cursorId}
            setCursorId={setCursorId}
          />
        );
    }
  } else {
    content = (
      <div className="flex h-full items-center justify-center text-[2.4dvh] text-white/60">
        {loadError ? t('leLoadFailed') : t('leLoading')}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[1000] flex flex-col bg-neutral-950 text-white">
      {loaded && currentStep !== null && hasLyrics(draft) && (
        <StepBar steps={steps} current={currentStep} />
      )}
      <div className="min-h-0 flex-1">{content}</div>
      {confirmIndex !== null && (
        <ChoicePopup
          title={t('leConfirmTitle')}
          subtitle={t('leConfirmHelp')}
          items={confirmItems}
          index={confirmIndex}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}
