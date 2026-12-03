import { musicLibraryApi, musicLibraryKeys, useMusicDownloadJobs } from '@seerial/api';
import type { MusicDownloadState } from '@seerial/domain';
import { useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useCallback, useMemo } from 'react';
import { Alert } from 'react-native';
import { useSessionStore } from '@/shared/session/session-store';

/**
 * "Add to library" (server downloads with yt-dlp). Only administrators can add content to the
 * server; the states of the jobs are polled while some are running.
 */
export function useAddToLibrary() {
  const queryClient = useQueryClient();
  const isAdmin = useSessionStore((state) => state.user?.type === 'admin');
  const { data: jobs } = useMusicDownloadJobs({ enabled: isAdmin });

  const states = useMemo(() => {
    const map = new Map<string, MusicDownloadState>();
    for (const job of [...(jobs ?? [])].reverse()) map.set(job.catalogTrackId, job.state);
    return map;
  }, [jobs]);

  const add = useCallback(
    async (type: 'track' | 'album', catalogId: string) => {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await musicLibraryApi.addToLibrary({ type, catalogId });
        void queryClient.invalidateQueries({ queryKey: musicLibraryKeys.downloads() });
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (error) {
        Alert.alert('No se pudo añadir', error instanceof Error ? error.message : String(error));
      }
    },
    [queryClient],
  );

  return { canAdd: isAdmin, states, add };
}
