import type { LyricFile, LyricFileRef } from '@seerial/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, unwrapApiPayload } from '../client';
import { API } from '../endpoints';

const refParams = (ref: LyricFileRef) => ({
  format: ref.format,
  role: ref.role,
  language: ref.language,
});

export const lyricFilesKey = (songId: string) => ['songs', 'lyric-files', songId] as const;

export async function fetchLyricFiles(songId: string): Promise<LyricFile[]> {
  const response = await apiClient.get(API.songs.lyricFiles(songId));
  return unwrapApiPayload<LyricFile[]>(response.data);
}

export async function fetchLyricFileContent(songId: string, ref: LyricFileRef): Promise<string> {
  const response = await apiClient.get(API.songs.lyricFileContent(songId), {
    params: refParams(ref),
  });
  return unwrapApiPayload<string>(response.data);
}

/** The lyric files of a song (original, pronunciation, translations). Needs an administrator. */
export function useLyricFiles(songId: string | undefined, enabled = true) {
  return useQuery<LyricFile[], Error>({
    queryKey: lyricFilesKey(songId ?? ''),
    queryFn: () => fetchLyricFiles(songId as string),
    enabled: enabled && !!songId,
    staleTime: 0,
  });
}

/** Saves (creating it if needed) a lyric file and refreshes the lyrics the players show. */
export function useSaveLyricFile(songId: string) {
  const queryClient = useQueryClient();
  return useMutation<LyricFile, Error, LyricFileRef & { content: string }>({
    mutationFn: async (body) => {
      const response = await apiClient.put(API.songs.lyricFiles(songId), body);
      return unwrapApiPayload<LyricFile>(response.data);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: lyricFilesKey(songId) }),
        queryClient.invalidateQueries({ queryKey: ['songs', 'lyrics', songId] }),
        queryClient.invalidateQueries({ queryKey: ['lyricsTimings'] }),
      ]);
    },
  });
}

export function useDeleteLyricFile(songId: string) {
  const queryClient = useQueryClient();
  return useMutation<void, Error, LyricFileRef>({
    mutationFn: async (ref) => {
      await apiClient.delete(API.songs.lyricFiles(songId), { params: refParams(ref) });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: lyricFilesKey(songId) }),
        queryClient.invalidateQueries({ queryKey: ['songs', 'lyrics', songId] }),
        queryClient.invalidateQueries({ queryKey: ['lyricsTimings'] }),
      ]);
    },
  });
}
