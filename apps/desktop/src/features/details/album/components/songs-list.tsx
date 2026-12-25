import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import {
  API,
  apiClient,
  useGetLiveVersions,
  useGetLyricsTimings,
  useGetMusicVideos,
} from '@seerial/api';
import type { Album, LiveVersion, MusicVideo, Song, SongLyricsTiming } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useNavigationType } from 'react-router';
import { shallow } from 'zustand/shallow';
import { playExtra, playLiveVersions } from '@/features/details/shared/play-extra';
import { songActions } from '@/features/downloads/actions';
import { lyricsEditorPath } from '@/features/lyrics-editor';
import ListTitle from '@/shared/components/text/list-title';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import DolbyAtmosBadge from '@/shared/components/ui/dolby-atmos-badge';
import FlexBox from '@/shared/components/ui/flex-box';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { refreshMetadataItems } from '../refresh-metadata-action';
import { getLiveVersionId, useLiveVersionsReorder } from '../use-live-versions-reorder';
import SongCard from './song-card';

interface SongsListProps {
  album: Album;
  songs: Song[];
  focusedSongId?: string;
  onSongFocus?: (songId: string) => void;
  onNavigateToRelated?: () => void;
  /** Keep the given order and number the rows 1..n (playlists), ignoring disc and track numbers. */
  keepOrder?: boolean;
  /** Song to focus when the list appears (back from its video). */
  restoreFocusSongId?: string;
}

/**
 * The song whose video was opened in the player, and the entry of the history it was opened from:
 * the player is another route, so nothing else of the page is kept.
 */
const videoReturn: { locationKey?: string; songId?: string } = {};

/** The song to focus when the page is shown again after watching its video. */
export function useVideoReturnSongId(): string | undefined {
  const navigationType = useNavigationType();
  const { key: locationKey } = useLocation();
  const [songId] = useState(() =>
    navigationType === 'POP' && videoReturn.locationKey === locationKey
      ? videoReturn.songId
      : undefined,
  );

  useEffect(() => {
    if (videoReturn.locationKey === locationKey) videoReturn.locationKey = undefined;
  }, [locationKey]);

  return songId;
}

function getSafeDiscNumber(song: Song): number {
  return song.discNumber > 0 ? song.discNumber : 1;
}

function getSafeTrackNumber(song: Song): number {
  return song.trackNumber > 0 ? song.trackNumber : Number.MAX_SAFE_INTEGER;
}

/** Order in which the songs are played: that of the playlist, or by disc and track. */
export function getPlaybackQueue(songs: Song[], keepOrder?: boolean): Song[] {
  return keepOrder
    ? songs
    : songs.toSorted(
        (a, b) =>
          getSafeDiscNumber(a) - getSafeDiscNumber(b) ||
          getSafeTrackNumber(a) - getSafeTrackNumber(b) ||
          a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
      );
}

function SongsList({
  album,
  songs,
  focusedSongId,
  onSongFocus,
  onNavigateToRelated,
  keepOrder,
  restoreFocusSongId,
}: SongsListProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { key: locationKey } = useLocation();

  // `keepOrder`: the "album" is a playlist
  const { data: musicVideos } = useGetMusicVideos<MusicVideo[]>(
    keepOrder ? { playlistId: album.id } : { albumId: album.id },
  );
  const videoBySongId = useMemo(
    () => new Map(musicVideos?.map((video) => [video.songId, video])),
    [musicVideos],
  );

  const { data: lyricsTimings } = useGetLyricsTimings<SongLyricsTiming[]>(
    keepOrder ? { playlistId: album.id } : { albumId: album.id },
  );
  const lyricsBySongId = useMemo(
    () => new Map(lyricsTimings?.map(({ songId, timing }) => [songId, timing])),
    [lyricsTimings],
  );

  // Performances in concerts: extras, and chapters of the movies of the collection
  const { data: liveVersions } = useGetLiveVersions<LiveVersion[]>(
    keepOrder ? { playlistId: album.id } : { albumId: album.id },
  );
  const liveBySongId = useMemo(() => {
    const bySong = new Map<string, LiveVersion[]>();
    for (const version of liveVersions ?? []) {
      bySong.set(version.songId, [...(bySong.get(version.songId) ?? []), version]);
    }
    return bySong;
  }, [liveVersions]);
  const [liveMenuSong, setLiveMenuSong] = useState<Song | null>(null);
  const liveReorder = useLiveVersionsReorder();

  const playLive = (songId: string, versions: LiveVersion[], index: number) => {
    videoReturn.locationKey = locationKey;
    videoReturn.songId = songId;
    void playLiveVersions(
      navigate,
      versions,
      index,
      keepOrder ? { playlistId: album.id } : { albumId: album.id },
      album.title,
    );
  };

  const playMusicVideo = (songId: string, video: MusicVideo) => {
    videoReturn.locationKey = locationKey;
    videoReturn.songId = songId;
    void playExtra(
      navigate,
      video,
      keepOrder ? { playlistId: album.id } : { albumId: album.id },
      album.title,
    );
  };
  const hasRestoredFocusRef = useRef(false);
  useEffect(() => {
    if (!restoreFocusSongId || hasRestoredFocusRef.current || songs.length === 0) return;

    const frame = window.requestAnimationFrame(() => {
      hasRestoredFocusRef.current = true;
      setFocus(restoreFocusSongId);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [restoreFocusSongId, songs.length]);
  const { currentSong, isPlaying, setPlaybackContext } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      isPlaying: state.isPlaying,
      setPlaybackContext: state.setPlaybackContext,
    }),
    shallow,
  );

  // Reordering (playlists, administrators only): the list is kept here while a song is moved, and
  // every move is saved right away. The playlist stays in that order, also after a rescan.
  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();
  const [localSongs, setLocalSongs] = useState(songs);
  const [reorderingSongId, setReorderingSongId] = useState<string | null>(null);
  const [menuSong, setMenuSong] = useState<Song | null>(null);
  const reorderingRef = useRef(false);
  reorderingRef.current = reorderingSongId !== null;
  const localSongsRef = useRef(localSongs);
  localSongsRef.current = localSongs;

  useEffect(() => {
    if (!reorderingRef.current) setLocalSongs(songs);
  }, [songs]);

  const canReorder = !!keepOrder && isAdmin;

  const moveSong = useCallback(
    async (songId: string, direction: 'up' | 'down') => {
      const current = localSongsRef.current;
      const index = current.findIndex((song) => song.id === songId);
      const target = direction === 'up' ? index - 1 : index + 1;
      if (index === -1 || target < 0 || target >= current.length) return;

      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      localSongsRef.current = next;
      setLocalSongs(next);

      setTimeout(() => {
        document
          .querySelector(`[data-focus-key="${songId}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);

      try {
        await apiClient.patch(API.playlists.reorderSongs(album.id), {
          orderedSongIds: next.flatMap((song) => (song.id ? [song.id] : [])),
        });
      } catch (error) {
        console.error('Error reordering songs:', error);
      }
    },
    [album.id],
  );

  const exitReorder = useCallback(() => {
    setReorderingSongId(null);
    void queryClient.invalidateQueries({ queryKey: ['playlists', 'getById', album.id] });
  }, [queryClient, album.id]);

  useKeyboardBack({
    enabled: reorderingSongId !== null,
    navigateOnBack: false,
    capture: true,
    stopPropagation: true,
    preAction: exitReorder,
  });

  const sortedSongs = useMemo(
    () =>
      keepOrder
        ? localSongs
        : songs.toSorted(
            (a, b) =>
              getSafeTrackNumber(a) - getSafeTrackNumber(b) ||
              a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
          ),
    [songs, localSongs, keepOrder],
  );

  const discNumbers = useMemo(
    () =>
      [...new Set(sortedSongs.map((song) => getSafeDiscNumber(song)))].toSorted((a, b) => a - b),
    [sortedSongs],
  );

  const queue = useMemo(
    () => getPlaybackQueue(keepOrder ? localSongs : songs, keepOrder),
    [songs, localSongs, keepOrder],
  );

  const showTracksHeader =
    keepOrder || discNumbers.length === 0 || (discNumbers.length === 1 && discNumbers[0] === 1);

  if (songs.length === 0) {
    return null;
  }

  const menuVideo = menuSong?.id ? videoBySongId.get(menuSong.id) : undefined;
  const menuLive = menuSong?.id ? liveBySongId.get(menuSong.id) : undefined;
  const liveMenuVersions =
    liveReorder.movingVersions ??
    (liveMenuSong?.id ? (liveBySongId.get(liveMenuSong.id) ?? []) : []);
  // The order is for everybody: only administrators can change it
  const canReorderLive = isAdmin && !!liveMenuSong?.id && liveMenuVersions.length > 1;

  return (
    <FlexBox direction="column" gap={1} width="100%" padding="0 4rem">
      {showTracksHeader ? (
        <>
          <ListTitle className="pl-0! py-[3dvh]">{t('tracks')}</ListTitle>
          <FlexBox direction="column" gap={0.6} width="100%">
            {sortedSongs.map((song, index) => {
              return (
                <SongCard
                  key={song.id ?? `${song.title}-${song.fileSrc}`}
                  song={song}
                  displayNumber={keepOrder ? index + 1 : undefined}
                  showCover={keepOrder}
                  hasMusicVideo={
                    !!song.id && (videoBySongId.has(song.id) || liveBySongId.has(song.id))
                  }
                  lyricsTiming={song.id ? lyricsBySongId.get(song.id) : undefined}
                  currentSongId={currentSong?.id}
                  focusedSongId={focusedSongId}
                  isPlaying={isPlaying}
                  onClick={() =>
                    song.id && reorderingSongId === song.id
                      ? exitReorder()
                      : setPlaybackContext(song, album, queue)
                  }
                  onLongPress={reorderingSongId === null ? () => setMenuSong(song) : undefined}
                  isReordering={!!song.id && reorderingSongId === song.id}
                  canMoveUp={index > 0}
                  canMoveDown={index < sortedSongs.length - 1}
                  onReorderMove={(direction) => song.id && moveSong(song.id, direction)}
                  onFocus={() => song.id && onSongFocus?.(song.id)}
                  onNavigateToRelated={
                    index === sortedSongs.length - 1 ? onNavigateToRelated : undefined
                  }
                />
              );
            })}
          </FlexBox>
        </>
      ) : (
        <FlexBox direction="column" gap={1.25} width="100%">
          {discNumbers.map((discNumber, discIndex) => {
            const songsByDisc = sortedSongs.filter(
              (song) => getSafeDiscNumber(song) === discNumber,
            );

            return (
              <FlexBox direction="column" gap={0.6} width="100%" key={`disc-${discNumber}`}>
                <ListTitle className="pl-0! py-[3dvh]">
                  {t('disc')} {discNumber}
                </ListTitle>
                {songsByDisc.map((song, songIndex) => {
                  return (
                    <SongCard
                      key={song.id ?? `${song.title}-${song.fileSrc}`}
                      song={song}
                      hasMusicVideo={
                        !!song.id && (videoBySongId.has(song.id) || liveBySongId.has(song.id))
                      }
                      lyricsTiming={song.id ? lyricsBySongId.get(song.id) : undefined}
                      currentSongId={currentSong?.id}
                      focusedSongId={focusedSongId}
                      isPlaying={isPlaying}
                      onClick={() => setPlaybackContext(song, album, queue)}
                      onLongPress={() => setMenuSong(song)}
                      onFocus={() => song.id && onSongFocus?.(song.id)}
                      onNavigateToRelated={
                        discIndex === discNumbers.length - 1 && songIndex === songsByDisc.length - 1
                          ? onNavigateToRelated
                          : undefined
                      }
                    />
                  );
                })}
              </FlexBox>
            );
          })}
        </FlexBox>
      )}
      {menuSong && (
        <CardContextMenu
          title={menuSong.title}
          previousFocusKey={menuSong.id}
          onClose={() => setMenuSong(null)}
          items={[
            ...(menuVideo
              ? [
                  {
                    label: t('playMusicVideo'),
                    action: () => playMusicVideo(menuVideo.songId, menuVideo),
                  },
                ]
              : []),
            ...(menuLive
              ? [{ label: t('liveVersions'), action: () => setLiveMenuSong(menuSong) }]
              : []),
            // `keepOrder`: the "album" is a playlist
            ...songActions(
              menuSong,
              keepOrder ? { playlistId: album.id } : { albumId: album.id },
            ).map(({ label, run }) => ({ label, action: run })),
            ...(menuSong.id
              ? refreshMetadataItems({ songId: menuSong.id }, isAdmin, queryClient)
              : []),
            ...(menuSong.id && isAdmin
              ? [
                  {
                    label: t('leEditLyrics'),
                    action: () =>
                      navigate(lyricsEditorPath(menuSong.id as string), {
                        state: { song: menuSong, album },
                      }),
                  },
                ]
              : []),
            ...(canReorder
              ? [
                  {
                    label: t('reorderMode'),
                    action: () => setReorderingSongId(menuSong.id ?? null),
                  },
                ]
              : []),
          ]}
        />
      )}
      {liveMenuSong && (
        <CardContextMenu
          title={liveMenuSong.title}
          previousFocusKey={liveMenuSong.id}
          onClose={() => setLiveMenuSong(null)}
          wide
          hint={
            canReorderLive
              ? t(liveReorder.movingId ? 'liveReorderMovingHint' : 'liveReorderHint')
              : undefined
          }
          reorder={
            canReorderLive
              ? {
                  movingId: liveReorder.movingId,
                  onStart: (id) =>
                    liveMenuSong.id && liveReorder.start(liveMenuSong.id, liveMenuVersions, id),
                  onMove: liveReorder.moveBy,
                  onEnd: liveReorder.end,
                }
              : undefined
          }
          items={liveMenuVersions.map((version, index) => ({
            id: getLiveVersionId(version),
            label: version.subtitle ?? version.title,
            // Where it comes from: the type of the extra, or the movie
            detail: (version.extraType
              ? [
                  t(`extraType.${version.extraType}`, { defaultValue: version.extraType }),
                  version.extraSubtitle ?? (version.year ? `${version.year}` : ''),
                ]
              : [version.title, version.year ? `(${version.year})` : '']
            )
              .filter(Boolean)
              .join(' · '),
            trailing: version.hasDolbyAtmos ? (
              <DolbyAtmosBadge height="1.4dvh" className="text-white" />
            ) : null,
            action: () => liveMenuSong.id && playLive(liveMenuSong.id, liveMenuVersions, index),
          }))}
        />
      )}
    </FlexBox>
  );
}

export default memo(SongsList);
