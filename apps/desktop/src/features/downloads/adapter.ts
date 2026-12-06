/**
 * Sits in front of the requests of the app: in the downloads screens, without connection and when
 * playing a downloaded video, they are answered from the device.
 */
import {
  type AxiosAdapter,
  type AxiosResponse,
  apiClient,
  defaultHttpAdapter,
  type InternalAxiosRequestConfig,
} from '@seerial/api';
import type { Video } from '@seerial/domain';
import { getCatalog, useDownloadsStore } from './catalog';
import { useConnectivityStore } from './connectivity-store';
import { applyWatch, type LocalAnswer, resolveLocal } from './local-api';
import { isDownloadsPath, localUser, playerVideoId } from './scope';

/** Content requests: the rest (libraries list, settings…) goes to the server when there is one. */
const CONTENT_PATH =
  /^\/(movies|series|seasons|episodes|videos|albums|songs|playlists\/|libraries\/|collections|video-streaming|images\/animated-artwork|watch-lists)/;

const remote = defaultHttpAdapter();

const answer = (config: InternalAxiosRequestConfig, data: unknown): AxiosResponse => ({
  data: { success: true, data },
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
});

function parseBody(data: unknown): Record<string, unknown> | undefined {
  if (typeof data !== 'string') return data as Record<string, unknown> | undefined;
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}

function isLocalRequest(path: string): boolean {
  if (useConnectivityStore.getState().offline) return true;
  const { pathname } = window.location;
  if (isDownloadsPath(pathname)) return CONTENT_PATH.test(path);

  // Playing a downloaded video: its data is that of the local file
  const videoId = playerVideoId(pathname);
  if (!videoId || getCatalog().entries[`video:${videoId}`]?.status !== 'done') return false;
  return new RegExp(`^/videos/(playback-info/)?${videoId}(/segments|/track-selection)?$`).test(
    path,
  );
}

function save(result: LocalAnswer, sent: boolean) {
  const { userId } = localUser();
  const { update } = useDownloadsStore.getState();
  if (result.watch && userId) {
    const changes = result.watch;
    update((catalog) => applyWatch(catalog, userId, changes, !sent));
  }
  const tracks = result.tracks;
  if (tracks && getCatalog().videos[tracks.videoId]) {
    update((catalog) => {
      const video = catalog.videos[tracks.videoId];
      const next: Video = {
        ...video,
        selectedAudioTrack: tracks.selectedAudioTrack ?? video.selectedAudioTrack,
        selectedSubtitleTrack: tracks.selectedSubtitleTrack ?? video.selectedSubtitleTrack,
      };
      return { ...catalog, videos: { ...catalog.videos, [video.id]: next } };
    });
  }
}

/** Progress may have changed on another device: ask the server when it is there. */
async function refreshProgress(config: InternalAxiosRequestConfig, videoId: string) {
  const { userId } = localUser();
  if (!userId || useConnectivityStore.getState().offline) return;
  if (getCatalog().watch[userId]?.[videoId]?.dirty) return;
  try {
    const response = await remote({ ...config, timeout: 3000 });
    const video = (response.data as { data?: Video })?.data;
    const watch = video?.watchLists?.find((item) => item.userId === userId);
    if (!watch) return;
    const change = { videoId, timeWatched: watch.timeWatched, watched: watch.watched };
    useDownloadsStore.getState().update((catalog) => applyWatch(catalog, userId, [change], false));
  } catch {
    // The local progress will do
  }
}

const downloadsAdapter: AxiosAdapter = async (config) => {
  if (config.seerialRemote) return remote(config);

  const method = (config.method ?? 'get').toUpperCase();
  const path = (config.url ?? '').split('?')[0];
  const local = resolveLocal(getCatalog(), localUser(), method, path, parseBody(config.data));

  if (!isLocalRequest(path)) {
    // Progress of downloaded videos is kept on the device too, whoever sends it
    if (method !== 'GET' && local?.watch) {
      try {
        const response = await remote(config);
        save(local, true);
        return response;
      } catch (error) {
        if ((error as { response?: unknown }).response) throw error;
        save(local, false);
        return answer(config, null);
      }
    }
    return remote(config);
  }

  if (method === 'GET') {
    const videoId = /^\/videos\/([^/]+)$/.exec(path)?.[1];
    if (videoId) {
      await refreshProgress(config, videoId);
      return answer(config, resolveLocal(getCatalog(), localUser(), method, path)?.data ?? null);
    }
    if (local) return answer(config, local.data);
    if (!useConnectivityStore.getState().offline) return remote(config);
    // Nothing kept: empty content, and a failure for what only the server knows
    if (!CONTENT_PATH.test(path) || config.responseType === 'blob') {
      throw new Error('Not available without connection');
    }
    return answer(config, null);
  }

  if (!local) {
    if (useConnectivityStore.getState().offline)
      throw new Error('Not available without connection');
    return remote(config);
  }

  let sent = false;
  if ((local.watch || local.tracks) && !useConnectivityStore.getState().offline) {
    // Also on the server, when it is there. Track choices of converted files keep their indexes.
    sent = await Promise.resolve(remote({ ...config, timeout: 5000 })).then(
      () => true,
      () => false,
    );
  }
  save(local, sent);
  return answer(config, local.data);
};

export function installDownloadsAdapter() {
  apiClient.defaults.adapter = downloadsAdapter;
}
