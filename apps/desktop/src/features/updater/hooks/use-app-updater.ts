import { getVersion } from '@tauri-apps/api/app';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Longest wait for the update server (offline, GitHub down...). Nothing is shown if it fails. */
const CHECK_TIMEOUT_MS = 8000;

export type UpdatePhase =
  | 'idle'
  /** A new version exists and the user has to decide. */
  | 'available'
  | 'downloading'
  | 'installing'
  | 'restarting'
  | 'error';

export interface AppUpdaterState {
  phase: UpdatePhase;
  currentVersion: string | null;
  newVersion: string | null;
  /** Bytes downloaded / total (total is null when the server does not send it). */
  downloaded: number;
  total: number | null;
  error: string | null;
}

const INITIAL: AppUpdaterState = {
  phase: 'idle',
  currentVersion: null,
  newVersion: null,
  downloaded: 0,
  total: null,
  error: null,
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

/**
 * Looks for a new version once, silently, when the app starts. If there is one the phase becomes
 * `available`; the user decides whether to `install` it (download, install and restart) or to
 * `dismiss` it. A failed check shows nothing. Nothing is checked while the app is running.
 */
export function useAppUpdater() {
  const [state, setState] = useState<AppUpdaterState>(INITIAL);
  const updateRef = useRef<Update | null>(null);

  useEffect(() => {
    // Development builds are never updated
    if (import.meta.env.DEV) return;

    let cancelled = false;
    void (async () => {
      try {
        const update = await withTimeout(check(), CHECK_TIMEOUT_MS);
        if (!update || cancelled) return;

        updateRef.current = update;
        const currentVersion = await getVersion().catch(() => null);
        setState((s) => ({ ...s, phase: 'available', currentVersion, newVersion: update.version }));
      } catch (error) {
        console.warn('[updater] check failed:', error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const install = useCallback(async () => {
    const update = updateRef.current;
    if (!update) return;

    setState((s) => ({ ...s, phase: 'downloading', error: null, downloaded: 0, total: null }));
    try {
      await update.downloadAndInstall((event) => {
        switch (event.event) {
          case 'Started':
            setState((s) => ({ ...s, total: event.data.contentLength ?? null }));
            break;
          case 'Progress':
            setState((s) => ({ ...s, downloaded: s.downloaded + event.data.chunkLength }));
            break;
          case 'Finished':
            setState((s) => ({ ...s, phase: 'installing' }));
            break;
        }
      });
      setState((s) => ({ ...s, phase: 'restarting' }));
      await relaunch();
    } catch (error) {
      console.error('[updater] update failed:', error);
      setState((s) => ({
        ...s,
        phase: 'error',
        error: error instanceof Error ? error.message : String(error),
      }));
    }
  }, []);

  const dismiss = useCallback(() => setState((s) => ({ ...s, phase: 'idle' })), []);

  return { ...state, install, dismiss };
}
