import { doesFocusableExist, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useDeleteLyricFile, useSaveLyricFile } from '@seerial/api';
import type { Album, Song } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import CreateScreen from './create-screen';
import { type Draft, emptyDraft, isDirty, loadDraft, saveDraft } from './draft';
import OverviewScreen from './overview-screen';
import ReviewScreen from './review-screen';
import SecondaryScreen, { NewTranslationScreen } from './secondary-screen';
import SyncScreen from './sync-screen';
import TextScreen from './text-screen';
import type { Screen, ScreenProps } from './types';
import { Toast } from './ui';
import { useEditorKeyboardOwner, useEditorKeys } from './use-editor-keys';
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
  const isLoadingSong = useMusicStore((s) => s.isLoading);
  const setPlaybackContext = useMusicStore((s) => s.setPlaybackContext);
  const song = state?.song ?? (currentSong?.id === songId ? currentSong : null);

  const player = useSyncPlayer();
  useEditorKeyboardOwner();

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [screen, setScreen] = useState<Screen>({ name: 'overview' });
  const [cursorId, setCursorId] = useState('');
  const [saving, setSaving] = useState(false);
  const [exitArmed, setExitArmed] = useState(false);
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
    setExitArmed(false);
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

  const pausedOnce = useRef(false);
  useEffect(() => {
    if (!song || currentSong?.id !== song.id || isLoadingSong || pausedOnce.current) return;
    pausedOnce.current = true;
    void player.pause();
  }, [currentSong?.id, isLoadingSong, player, song]);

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
    if (isDirty(draft) && !exitArmed) {
      setExitArmed(true);
      notify(t('leUnsavedChanges'));
      return;
    }
    leave();
  }, [draft, exitArmed, leave, notify, t]);

  const doSave = useCallback(async () => {
    if (saving) return;
    if (!isDirty(draft)) {
      notify(t('leNothingToSave'));
      return;
    }
    setSaving(true);
    try {
      await saveDraft(
        draft,
        (ref) => save.mutateAsync(ref),
        (ref) => remove.mutateAsync(ref),
      );
      setDraft(await loadDraft(songId));
      setExitArmed(false);
      notify(t('leSaved'));
    } catch {
      notify(t('leSaveFailed'));
    } finally {
      setSaving(false);
    }
  }, [draft, notify, remove, save, saving, songId, t]);

  const go = useCallback((next: Screen) => setScreen(next), []);
  const back = useCallback(() => setScreen({ name: 'overview' }), []);

  // While loading, Esc leaves
  useEditorKeys((key) => {
    if (key === 'back') leave();
    return true;
  }, !loaded);

  const common: ScreenProps = {
    draft,
    update,
    go,
    back,
    player,
    songTitle: song?.title ?? '',
    notify,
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
            onSave={() => void doSave()}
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
    <div className="fixed inset-0 z-[1000] bg-neutral-950 text-white">
      {content}
      <Toast message={toast} />
    </div>
  );
}
