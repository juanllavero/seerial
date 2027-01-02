import {
  getSignedExternalSubtitleUrl,
  getVideoSessionSubtitle,
  useGetVideoPlaybackInfo,
  useSetVideoTrackSelection,
} from '@seerial/api';
import type { AudioTrack, ExtrasOwner, PlayBackInfo, SubtitleTrack, Video } from '@seerial/domain';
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
import { downloadedVideo } from '@/features/downloads/catalog';
import { changeAudioWithDelay } from '@/shared/utils/playback-delay';
import { useMpvPlayer } from './use-mpv-player';
import type { PlaybackDelivery } from './use-playback-delivery';

/** The server has to read the whole file to extract a subtitle track. */
const SUBTITLE_POLL_MS = 2000;

/** ASS subtitles name fonts that usually are attached to the video. */
const isStyled = (track: SubtitleTrack) => track.codec === 'ASS' || track.codec === 'SSA';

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
export function useTrackSelection(
  video: Video | undefined,
  videoLoaded: boolean,
  /** Only for videos the server can convert: loose files always play as they are */
  delivery?: PlaybackDelivery,
  /** Loads the video again: a converted stream only carries the audio it was asked for */
  restartPlayback?: () => Promise<void>,
  /** Of a loose file, asked by its page: the server has nothing by video id for it */
  fileInfo?: PlayBackInfo,
  /** Of an extra video: its subtitle files are asked for by file */
  extra?: { filePath: string } & ExtrasOwner,
): TrackSelection {
  const { i18n } = useTranslation();
  const mpv = useMpvPlayer();
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const { data: videoInfo } = useGetVideoPlaybackInfo<PlayBackInfo>(video?.id ?? '', {
    enabled: !!video?.id && (serverUrl !== '' || !!downloadedVideo(video.id)),
  });
  const playBackInfo = fileInfo ?? videoInfo;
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
  /** Number of the latest subtitle shown: an extraction that ends later is dropped */
  const subtitleRequestRef = useRef(0);
  const directSessionRef = useRef<string | null>(null);
  const sessionIdRef = delivery?.sessionIdRef ?? directSessionRef;
  const needsConversion = delivery?.needsConversion;
  const setAudio = delivery?.setAudio;
  // Through a ref: a new callback must not apply the tracks again
  const restartPlaybackRef = useRef(restartPlayback);
  restartPlaybackRef.current = restartPlayback;
  const extraRef = useRef(extra);
  extraRef.current = extra;

  useEffect(
    () => () => {
      subtitleRequestRef.current++;
    },
    [],
  );

  useEffect(() => {
    selectionRef.current = selection;
    if (selection) setAudio?.(selection.audio);
  }, [selection, setAudio]);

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

  /** Hands mpv a subtitle file next to the video. */
  const addSubtitleFile = useCallback(
    async (videoId: string, track: SubtitleTrack) => {
      if (!track.externalFile) return undefined;
      try {
        // The copy of a downloaded video, or the one of the server
        const local = downloadedVideo(videoId)?.subtitles?.[track.externalFile];
        const extraFile = extraRef.current;
        const url = local
          ? ''
          : await getSignedExternalSubtitleUrl(
              extraFile
                ? { ...extraFile, file: track.externalFile }
                : { videoId, file: track.externalFile },
            );
        if (!local && !url) return undefined;
        const mpvId = await mpv.addExternalSubtitle(
          local ?? `${serverUrl}${url}`,
          track.title || track.externalFile,
          track.languageTag,
        );
        if (mpvId === null) return undefined;
        externalIdsRef.current.set(track.id, mpvId);
        return mpvId;
      } catch (error) {
        console.error(`Could not load the subtitle file ${track.externalFile}`, error);
        return undefined;
      }
    },
    [serverUrl, mpv.addExternalSubtitle],
  );

  /**
   * Subtitle prepared by the server for a converted stream, which carries none: a track of the
   * file, or an ASS file next to it along with the fonts of the video.
   */
  const loadSessionSubtitle = useCallback(
    async (sessionId: string, track: SubtitleTrack, request: number) => {
      const poll = async (): Promise<number | undefined> => {
        if (request !== subtitleRequestRef.current) return undefined;
        const { url } = await getVideoSessionSubtitle(sessionId, track.id);
        if (!url) {
          await new Promise<void>((resolve) => setTimeout(resolve, SUBTITLE_POLL_MS));
          return poll();
        }
        if (request !== subtitleRequestRef.current) return undefined;
        const mpvId = await mpv.addExternalSubtitle(
          `${serverUrl}${url}`,
          track.title || track.externalFile || track.languageTag,
          track.languageTag,
        );
        if (mpvId === null) return undefined;
        externalIdsRef.current.set(track.id, mpvId);
        return mpvId;
      };
      return poll();
    },
    [serverUrl, mpv.addExternalSubtitle],
  );

  const showSubtitle = useCallback(
    async (track: SubtitleTrack | null) => {
      const request = ++subtitleRequestRef.current;
      const sessionId = sessionIdRef.current;
      if (!track || (!track.externalFile && !sessionId)) {
        await mpv.setSubtitleTrack(track?.id ?? 0);
        return;
      }

      let mpvId = externalIdsRef.current.get(track.id);
      if (mpvId === undefined) {
        // Nothing, rather than another track, until (or unless) the file can be read
        await mpv.setSubtitleTrack(0);
        // The other subtitle files were already added, if they could be read
        if (!sessionId || (track.externalFile && !isStyled(track))) return;
        try {
          mpvId = await loadSessionSubtitle(sessionId, track, request);
        } catch (error) {
          console.error('Could not load the subtitle track', error);
          // A file can still be shown as it is, without the fonts of the video
          const videoId = selectionRef.current?.videoId;
          if (videoId !== undefined && request === subtitleRequestRef.current) {
            mpvId = await addSubtitleFile(videoId, track);
          }
        }
      }
      if (mpvId !== undefined && request === subtitleRequestRef.current) {
        await mpv.setExternalSubtitleTrack(mpvId);
      }
    },
    [
      mpv.setSubtitleTrack,
      mpv.setExternalSubtitleTrack,
      loadSessionSubtitle,
      addSubtitleFile,
      sessionIdRef,
    ],
  );

  /** Hands mpv the subtitle files next to the video: it only opens the streams of the file. */
  const addExternalSubtitles = useCallback(
    async (videoId: string, tracks: SubtitleTrack[]) => {
      externalIdsRef.current = new Map();

      for (const track of tracks) {
        // A converted stream has no fonts: its ASS files are asked for when they are shown
        if (sessionIdRef.current !== null && isStyled(track)) continue;
        await addSubtitleFile(videoId, track);
      }
    },
    [addSubtitleFile, sessionIdRef],
  );

  // mpv picks its own tracks every time it opens the file (first load and recoveries), and drops
  // the subtitle files added to the previous load
  useEffect(() => {
    const chosen = selectionRef.current;
    if (!videoLoaded || !isReady || !chosen) return;

    // The original file with audio the receiver cannot decode: load it again, converted
    if (sessionIdRef.current === null && needsConversion?.(chosen.audio?.codec)) {
      void restartPlaybackRef.current?.();
      return;
    }

    void (async () => {
      try {
        await addExternalSubtitles(chosen.videoId, subtitleTracksRef.current ?? []);
        const audio = chosen.audio;
        const converted = sessionIdRef.current !== null;
        if (audio && !converted) await changeAudioWithDelay(() => mpv.setAudioTrack(audio.id));
        // The latest choice: the user may have picked another one while the files were added
        await showSubtitle(selectionRef.current?.subtitle ?? null);
        // A converted stream has no titles: keep those of the file, if it was ever opened
        if (!converted) setTitles(await invoke<TrackTitles>('get_track_titles'));
      } catch (error) {
        console.error('Could not apply the selected tracks', error);
      }
    })();
  }, [
    videoLoaded,
    isReady,
    addExternalSubtitles,
    mpv.setAudioTrack,
    showSubtitle,
    sessionIdRef,
    needsConversion,
  ]);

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

      const next: Selection = {
        videoId: video.id,
        audio: track,
        subtitle: subtitleIndex === undefined ? (selectionRef.current?.subtitle ?? null) : subtitle,
      };
      // At once: a restart reads them before the next render
      selectionRef.current = next;
      setAudio?.(track);
      setSelection(next);

      const audioIndex = (video.audioTracks ?? []).findIndex((t) => t.id === track.id);
      if (audioIndex !== -1) {
        // The server applies the same choice to the other episodes of the series
        saveSelection({
          selectedAudioTrack: audioIndex,
          ...(subtitleIndex !== undefined && { selectedSubtitleTrack: subtitleIndex }),
        });
      }

      if (sessionIdRef.current !== null || needsConversion?.(track.codec)) {
        await restartPlaybackRef.current?.();
        return;
      }
      await changeAudioWithDelay(() => mpv.setAudioTrack(track.id));
      if (subtitleIndex !== undefined) await showSubtitle(subtitle);
    },
    [
      video,
      subtitleTracks,
      playbackConfig,
      i18n.language,
      mpv.setAudioTrack,
      showSubtitle,
      saveSelection,
      sessionIdRef,
      setAudio,
      needsConversion,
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
      // A loose file has no video to keep the choice in
      if (video.id && (!track || index !== -1)) saveSelection({ selectedSubtitleTrack: index });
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
