import { type Album, DESKTOP_PADDING_LEFT, formatTime, type Song } from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import { NavigationButton } from '@/shared/components/navigation';
import { ListTitle, Tertiary } from '@/shared/components/text';
import FlexBox from '@/shared/components/ui/flex-box';

/** Songs shown: the first ones only (the queue still has all the songs of the album). */
const MAX_SONGS = 4;

interface SongWithAlbum extends Song {
  album: Album;
}

interface RelatedSongsSectionProps {
  albums: Album[];
  songs: Song[];
  onSongFocus?: (songId: string) => void;
  /** `index` is the position of the song in the list. */
  onArrowPress?: (direction: string, index: number) => boolean | undefined;
}

function RelatedSongsSection({
  albums,
  songs,
  onSongFocus,
  onArrowPress,
}: RelatedSongsSectionProps) {
  const { t } = useTranslation();
  const { currentSong, isPlaying, setPlaybackContext } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      isPlaying: state.isPlaying,
      setPlaybackContext: state.setPlaybackContext,
    }),
    shallow,
  );

  const songsWithAlbum = useMemo<SongWithAlbum[]>(() => {
    const albumMap = new Map(albums.map((album) => [album.id, album]));
    return songs.flatMap((song) => {
      const album = song.albumId ? albumMap.get(song.albumId) : undefined;
      return album ? [{ ...song, album }] : [];
    });
  }, [albums, songs]);

  const queueByAlbumId = useMemo(() => {
    const grouped = new Map<string, Song[]>();

    for (const song of songsWithAlbum) {
      const current = grouped.get(song.album.id) ?? [];
      current.push(song);
      grouped.set(song.album.id, current);
    }

    return grouped;
  }, [songsWithAlbum]);

  if (songsWithAlbum.length === 0) return null;

  return (
    <FlexBox direction="column" gap={1.5} width="100%" css={{ minWidth: 0 }}>
      <ListTitle>{t('music')}</ListTitle>

      <div
        className="z-10 flex w-full min-w-0 flex-col gap-3"
        style={{ paddingLeft: DESKTOP_PADDING_LEFT, paddingRight: DESKTOP_PADDING_LEFT }}
      >
        {songsWithAlbum.slice(0, MAX_SONGS).map((song, index) => {
          const queue = queueByAlbumId.get(song.album.id) ?? [song];

          return (
            <NavigationButton
              key={song.id}
              customKey={`related-song-${song.id}`}
              className="shrink-0 transition-none justify-start rounded-xl! py-12! px-8!"
              onClick={() => setPlaybackContext(song, song.album, queue)}
              onFocus={() => onSongFocus?.(song.id ?? '')}
              onArrowPress={
                onArrowPress ? (direction) => onArrowPress(direction, index) : undefined
              }
            >
              <FlexBox direction="column" gap={0.2} width="100%" className="overflow-hidden">
                <FlexBox gap={1} align="center" width="100%">
                  <Tertiary className="text-current! truncate">{song.title}</Tertiary>
                </FlexBox>
                <Tertiary className="text-current! truncate opacity-60 text-[1.5vh]!">
                  {song.album.title}
                  {song.duration ? ` · ${formatTime(song.duration)}` : ''}
                </Tertiary>
              </FlexBox>
            </NavigationButton>
          );
        })}
      </div>
    </FlexBox>
  );
}

export default memo(RelatedSongsSection);
