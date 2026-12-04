import {
  getSignedExternalSubtitleUrl,
  useGetVideoPlaybackInfo,
  useSetVideoTrackSelection,
} from '@seerial/api';
import type { AudioTrack, PlayBackInfo, SubtitleTrack, Video } from '@seerial/domain';
import {
  findPreferredSubtitleIndex,
  getAudioTrack,
  getSubtitleTrack,
  SUBTITLES_OFF,
} from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeAudioWithDelay } from '@/shared/utils/playback-delay';
import { useMpvPlayer } from './use-mpv-player';

interface Selection {
  videoId: string;
  audio: AudioTrack | null;
  subtitle: SubtitleTrack | null;
}

/** Title written in the file for each track, by ffprobe stream index (same ids as the server). */
export type TrackTitles = Record<number, string>;

export interface TrackSelection {
  audioTracks: AudioTrack[];
  subtitleTracks: SubtitleTrack[];
  selectedAudio: AudioTrack | null;
  selectedSubtitle: SubtitleTrack | null;
  titles: TrackTitles;
  chooseAudio: (track: AudioTrack) => Promise<void>;
  chooseSubtitle: (track: SubtitleTrack | null) => Promise<void>;
}

/**
 * Owns the audio and subtitle choice of the video being played.
 * It must live in the player page: the controls (and their menus) are unmounted every time they
 * hide, so a choice kept there would be lost and replaced by the default one.
 */
export function useTrackSelection(video: Video | undefined, videoLoaded: boolean): TrackSelection {
  const { i18n } = useTranslation();
  const mpv = useMpvPlayer();
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const { data: playBackInfo } = useGetVideoPlaybackInfo<PlayBackInfo>(video?.id ?? '', {
    enabled: !!video?.id && serverUrl !== '',
  });
  // The track choice belongs to the user: it never changes what other users get
  const { mutate: saveSelection } = useSetVideoTrackSelection<
    void,
    { selectedAudioTrack?: number; selectedSubtitleTrack?: number }
  >(video?.id ?? '');

  const [selection, setSelection] = useState<Selection | null>(null);
  const [titles, setTitles] = useState<TrackTitles>({});
  const selectionRef = useRef<Selection | null>(null);
  const queryClient = useQueryClient();
  const current = selection && selection.videoId === video?.id ? selection : null;
  const isReady = current !== null;
  const playbackConfig = playBackInfo?.playBackConfig;
  const mediaInfo = playBackInfo?.mediaInfoData;
  // Read from the file on every playback: it also has the subtitle files next to the video, which
  // may have been added after the scan. The tracks inside the file come first, as stored.
  const subtitleTracks = mediaInfo?.subtitleTracks ?? video?.subtitleTracks;
  const subtitleTracksRef = useRef(subtitleTracks);
  subtitleTracksRef.current = subtitleTracks;
  // mpv id of each subtitle file added to the current load, by the id of its track
  const externalIdsRef = useRef(new Map<number, number>());

  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  // The cached videos still hold the previous tracks and position, and the next playback would
  // start from them. Dropped on leaving the player: refetching while playing would reload it.
  useEffect(() => () => queryClient.removeQueries({ queryKey: ['videos', 'get'] }), [queryClient]);

  // Default tracks, decided once per video: a later refresh of the data never changes them
  useEffect(() => {
    if (!video || !playbackConfig || selectionRef.current?.videoId === video.id) return;

    const subtitle = getSubtitleTrack(
      playbackConfig.preferSubLan,
      playbackConfig.subsMode,
      { ...video, subtitleTracks: subtitleTracksRef.current },
      i18n.language,
      playbackConfig.preferAudioLan,
    );
    const initial: Selection = {
      videoId: video.id,
      audio: getAudioTrack(playbackConfig.preferAudioLan, video),
      subtitle: typeof subtitle === 'string' ? null : subtitle,
    };
    selectionRef.current = initial;
    setSelection(initial);
  }, [video, playbackConfig, i18n.language]);

  const showSubtitle = useCallback(
    async (track: SubtitleTrack | null) => {
      if (!track?.externalFile) {
        await mpv.setSubtitleTrack(track?.id ?? 0);
        return;
      }
      const mpvId = externalIdsRef.current.get(track.id);
      // A file mpv could not read shows nothing rather than another track
      if (mpvId === undefined) await mpv.setSubtitleTrack(0);
      else await mpv.setExternalSubtitleTrack(mpvId);
    },
    [mpv.setSubtitleTrack, mpv.setExternalSubtitleTrack],
  );

  /** Hands mpv the subtitle files next to the video: it only opens the streams of the file. */
  const addExternalSubtitles = useCallback(
    async (videoId: string, tracks: SubtitleTrack[]) => {
      const ids = new Map<number, number>();
      externalIdsRef.current = ids;

      for (const track of tracks) {
        if (!track.externalFile) continue;
        try {
          const url = await getSignedExternalSubtitleUrl({ videoId, file: track.externalFile });
          if (!url) continue;
          const mpvId = await mpv.addExternalSubtitle(
            `${serverUrl}${url}`,
            track.title || track.externalFile,
            track.languageTag,
          );
          if (mpvId !== null) ids.set(track.id, mpvId);
        } catch (error) {
          console.error(`Could not load the subtitle file ${track.externalFile}`, error);
        }
      }
    },
    [serverUrl, mpv.addExternalSubtitle],
  );

  // mpv picks its own tracks every time it opens the file (first load and recoveries), and drops
  // the subtitle files added to the previous load
  useEffect(() => {
    const chosen = selectionRef.current;
    if (!videoLoaded || !isReady || !chosen) return;

    void (async () => {
      try {
        await addExternalSubtitles(chosen.videoId, subtitleTracksRef.current ?? []);
        const audio = chosen.audio;
        if (audio) await changeAudioWithDelay(() => mpv.setAudioTrack(audio.id));
        // The latest choice: the user may have picked another one while the files were added
        await showSubtitle(selectionRef.current?.subtitle ?? null);
        setTitles(await invoke<TrackTitles>('get_track_titles'));
      } catch (error) {
        console.error('Could not apply the selected tracks', error);
      }
    })();
  }, [videoLoaded, isReady, addExternalSubtitles, mpv.setAudioTrack, showSubtitle]);

  const chooseAudio = useCallback(
    async (track: AudioTrack) => {
      if (!video) return;

      // The subtitles depend on the audio (e.g. "only with foreign audio"): choose them again
      // for the new track, with the same rules as when the video is scanned
      const subtitleIndex = playbackConfig
        ? findPreferredSubtitleIndex(subtitleTracks, track, playbackConfig, i18n.language)
        : undefined;
      const subtitle =
        subtitleIndex !== undefined && subtitleIndex !== SUBTITLES_OFF
          ? (subtitleTracks?.[subtitleIndex] ?? null)
          : null;

      setSelection((previous) => ({
        videoId: video.id,
        audio: track,
        subtitle: subtitleIndex === undefined ? (previous?.subtitle ?? null) : subtitle,
      }));
      await changeAudioWithDelay(() => mpv.setAudioTrack(track.id));
      if (subtitleIndex !== undefined) await showSubtitle(subtitle);

      const audioIndex = (video.audioTracks ?? []).findIndex((t) => t.id === track.id);
      if (audioIndex !== -1) {
        // The server applies the same choice to the other episodes of the series
        saveSelection({
          selectedAudioTrack: audioIndex,
          ...(subtitleIndex !== undefined && { selectedSubtitleTrack: subtitleIndex }),
        });
      }
    },
    [
      video,
      subtitleTracks,
      playbackConfig,
      i18n.language,
      mpv.setAudioTrack,
      showSubtitle,
      saveSelection,
    ],
  );

  const chooseSubtitle = useCallback(
    async (track: SubtitleTrack | null) => {
      if (!video) return;

      setSelection((previous) => ({
        videoId: video.id,
        audio: previous?.audio ?? null,
        subtitle: track,
      }));
      await showSubtitle(track);

      const index = track
        ? (subtitleTracks ?? []).findIndex((t) => t.id === track.id)
        : SUBTITLES_OFF;
      if (!track || index !== -1) saveSelection({ selectedSubtitleTrack: index });
    },
    [video, subtitleTracks, showSubtitle, saveSelection],
  );

  return {
    audioTracks: mediaInfo?.audioTracks ?? video?.audioTracks ?? [],
    subtitleTracks: subtitleTracks ?? [],
    selectedAudio: current?.audio ?? null,
    selectedSubtitle: current?.subtitle ?? null,
    titles,
    chooseAudio,
    chooseSubtitle,
  };
}
