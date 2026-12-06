/**
 * Downloads the queued files, one at a time. What is left half done goes on from where it was.
 */
import { apiClient, getSignedExternalSubtitleUrl, unwrapApiPayload } from '@seerial/api';
import type { PlayBackInfo, Video } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { downloadsFolder, getCatalog, useDownloadsStore } from './catalog';
import { useConnectivityStore } from './connectivity-store';
import type { DownloadEntry } from './types';

const CONVERSION_POLL_MS = 3000;
const RETRY_MS = 15_000;

interface OfflineFile {
  jobId: string | null;
  status: 'queued' | 'processing' | 'ready' | 'error';
  progress: number;
  url: string | null;
  extension: string;
  tracks: Record<string, number>;
}

let working = false;
let retryTimer: number | undefined;

const patch = (key: string, change: Partial<DownloadEntry>) =>
  useDownloadsStore.getState().patchEntry(key, change);
/** Removed by the user, or the app changed server or lost the connection */
const interrupted = (entry: DownloadEntry) =>
  !getCatalog().entries[entry.key] ||
  useConnectivityStore.getState().offline ||
  useServerStore.getState().selectedServer?.url !== entry.serverUrl;

async function request<T>(method: 'get' | 'post' | 'delete', url: string, data?: unknown) {
  const response = await apiClient.request({ method, url, data, seerialRemote: true });
  return unwrapApiPayload<T>(response.data);
}

/** Waits for the server to have the file, converting it first when asked for a smaller one. */
async function prepare(entry: DownloadEntry): Promise<OfflineFile | null> {
  if (entry.kind === 'song') return request<OfflineFile>('post', `/offline/songs/${entry.id}`);

  let file = await request<OfflineFile>('post', `/offline/videos/${entry.id}`, {
    quality: entry.quality,
  });
  const poll = async (): Promise<OfflineFile | null> => {
    if (file.status === 'ready') return file;
    if (file.status === 'error') throw new Error('The server could not convert the video');
    patch(entry.key, { status: 'converting', progress: file.progress, jobId: file.jobId ?? '' });
    await new Promise((resolve) => setTimeout(resolve, CONVERSION_POLL_MS));
    if (interrupted(entry)) return null;
    file = await request<OfflineFile>('get', `/offline/jobs/${file.jobId}`);
    return poll();
  };
  return poll();
}

/** A converted file numbers its streams differently. */
function remapTracks(videoId: string, tracks: Record<string, number>) {
  if (!Object.keys(tracks).length) return;
  const remap = <T extends { id: number; externalFile?: string }>(list: T[] | undefined) =>
    list?.map((track) =>
      track.externalFile ? track : { ...track, id: tracks[String(track.id)] ?? track.id },
    );

  useDownloadsStore.getState().update((catalog) => {
    const video = catalog.videos[videoId];
    const info = catalog.playbackInfo[videoId];
    if (!video) return catalog;
    const nextVideo: Video = {
      ...video,
      audioTracks: remap(video.audioTracks),
      subtitleTracks: remap(video.subtitleTracks),
    };
    const nextInfo = info?.mediaInfoData && {
      ...info,
      mediaInfoData: {
        ...info.mediaInfoData,
        audioTracks: remap(info.mediaInfoData.audioTracks),
        subtitleTracks: remap(info.mediaInfoData.subtitleTracks),
      },
    };
    return {
      ...catalog,
      videos: { ...catalog.videos, [videoId]: nextVideo },
      playbackInfo: nextInfo
        ? { ...catalog.playbackInfo, [videoId]: nextInfo as PlayBackInfo }
        : catalog.playbackInfo,
    };
  });
}

/** The subtitle files next to the original video. */
async function fetchSubtitles(entry: DownloadEntry, folder: string) {
  const info = getCatalog().playbackInfo[entry.id];
  const tracks =
    info?.mediaInfoData?.subtitleTracks ?? getCatalog().videos[entry.id]?.subtitleTracks;
  const subtitles: Record<string, string> = {};

  for (const [index, track] of (tracks ?? []).entries()) {
    if (!track.externalFile) continue;
    try {
      const url = await getSignedExternalSubtitleUrl({
        videoId: entry.id,
        file: track.externalFile,
        expiresIn: '1h',
      });
      if (!url) continue;
      const extension = track.externalFile.split('.').pop() ?? 'srt';
      const saved = await invoke<{ path: string }>('downloads_fetch', {
        id: `${entry.key}:sub${index}`,
        url: `${entry.serverUrl}${url}`,
        folder,
        name: `video-${entry.id}-sub${index}.${extension}`,
      });
      subtitles[track.externalFile] = saved.path;
    } catch (error) {
      console.warn('Could not download the subtitle file', track.externalFile, error);
    }
  }
  return subtitles;
}

async function download(entry: DownloadEntry) {
  const file = await prepare(entry);
  if (!file?.url || interrupted(entry)) return;

  const folder = downloadsFolder();
  // A new conversion is a different file: never go on from the part of another one
  const suffix = file.jobId ? `-${file.jobId.slice(0, 8)}` : '';
  patch(entry.key, { status: 'downloading', progress: 0 });
  const saved = await invoke<{ path: string; size: number }>('downloads_fetch', {
    id: entry.key,
    url: `${entry.serverUrl}/api${file.url}`,
    folder,
    name: `${entry.key.replace(':', '-')}${suffix}.${file.extension || 'bin'}`,
  });

  if (!getCatalog().entries[entry.key]) {
    await invoke('downloads_delete_files', { paths: [saved.path] });
    return;
  }
  let subtitles: Record<string, string> | undefined;
  if (entry.kind !== 'song') {
    remapTracks(entry.id, file.tracks);
    subtitles = await fetchSubtitles(entry, folder);
  }
  patch(entry.key, {
    status: 'done',
    progress: 1,
    path: saved.path,
    size: saved.size,
    subtitles,
    jobId: undefined,
  });
  if (file.jobId) await request('delete', `/offline/jobs/${file.jobId}`).catch(() => undefined);
}

function nextEntry(): DownloadEntry | undefined {
  const serverUrl = useServerStore.getState().selectedServer?.url;
  return Object.values(getCatalog().entries)
    .filter(
      (entry) =>
        entry.serverUrl === serverUrl && entry.status !== 'done' && entry.status !== 'error',
    )
    .sort((a, b) => a.addedAt - b.addedAt)[0];
}

/** Starts the queue, if it is not already going. */
export async function processQueue(): Promise<void> {
  const { currentUser } = useServerStore.getState();
  if (working || !currentUser || useConnectivityStore.getState().offline) return;
  working = true;
  window.clearTimeout(retryTimer);

  const step = async (): Promise<void> => {
    const entry = nextEntry();
    if (!entry || useConnectivityStore.getState().offline) return;
    try {
      await download(entry);
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      const message = String((error as Error).message ?? error);
      if (message === 'cancelled') return step();
      // Without an answer of the server it is the connection: later
      const transient =
        !status && /connection|sending request|response body|timed out|Network/i.test(message);
      if (transient) {
        retryTimer = window.setTimeout(() => void processQueue(), RETRY_MS);
        return;
      }
      console.error('Download failed', entry.title, error);
      patch(entry.key, {
        status: 'error',
        error: status === 403 ? 'forbidden' : message,
      });
    }
    // Interrupted without an error (server changed): do not spin on it
    if (getCatalog().entries[entry.key] && interrupted(entry)) return;
    return step();
  };

  try {
    await step();
  } finally {
    working = false;
  }
}

export async function listenToProgress() {
  await listen<{ id: string; received: number; total: number }>('download-progress', (event) => {
    const { id, received, total } = event.payload;
    patch(id, { progress: total ? received / total : 0, size: total });
  });
}

/** Removes downloads (also the ones in course) with their files and the metadata left unused. */
export async function removeDownloads(keys: string[]) {
  const before = getCatalog();
  const removed = keys.map((key) => before.entries[key]).filter(Boolean);
  if (!removed.length) return;

  for (const entry of removed) {
    await invoke('downloads_cancel', { id: entry.key });
    if (entry.jobId) void request('delete', `/offline/jobs/${entry.jobId}`).catch(() => undefined);
  }

  useDownloadsStore.getState().update((catalog) => {
    const entries = { ...catalog.entries };
    for (const entry of removed) delete entries[entry.key];
    const left = Object.values(entries);
    const keep = <T>(record: Record<string, T>, used: (id: string) => boolean) =>
      Object.fromEntries(Object.entries(record).filter(([id]) => used(id)));
    const videoUsed = (id: string) => !!entries[`video:${id}`];
    return {
      ...catalog,
      entries,
      movies: keep(catalog.movies, (id) => left.some((e) => e.movieId === id)),
      series: keep(catalog.series, (id) => left.some((e) => e.seriesId === id)),
      albums: keep(catalog.albums, (id) => left.some((e) => e.albumId === id)),
      playlists: keep(catalog.playlists, (id) => left.some((e) => e.playlistIds.includes(id))),
      videos: keep(catalog.videos, videoUsed),
      playbackInfo: keep(catalog.playbackInfo, videoUsed),
      segments: keep(catalog.segments, videoUsed),
      lyrics: keep(catalog.lyrics, (id) => !!entries[`song:${id}`]),
    };
  });

  // Windows keeps the file locked while it is being written: give the cancel a moment
  const paths = removed.flatMap((entry) => [
    ...(entry.path ? [entry.path] : []),
    ...Object.values(entry.subtitles ?? {}),
  ]);
  const folder = downloadsFolder().replace(/[\\/]$/, '');
  const partial = removed
    .filter((entry) => !entry.path)
    .map((entry) => `${folder}/SeerialDownloads/${entry.key.replace(':', '-')}`);
  window.setTimeout(() => {
    void invoke('downloads_delete_files', { paths });
    for (const prefix of partial) void invoke('downloads_delete_partial', { prefix });
  }, 700);

  if (!Object.keys(getCatalog().entries).length) {
    await invoke('downloads_delete_images', { names: Object.values(getCatalog().images) });
    useDownloadsStore.getState().update((catalog) => ({ ...catalog, images: {} }));
  }
}
