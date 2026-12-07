import { useMusicStore } from '@seerial/stores';
import { memo, useMemo } from 'react';
import { shallow } from 'zustand/shallow';
import MarqueeText from '@/shared/components/text/marquee-text';
import DolbyAtmosBadge from '@/shared/components/ui/dolby-atmos-badge';
import FlexBox from '@/shared/components/ui/flex-box';
import AnimatedSoundBars from './animated-sound-bars';

/** Dot between the parts of the subtitle */
const SEPARATOR = ' · ';

function getArtistsText(artists?: string[]): string {
  if (!artists || artists.length === 0) {
    return '';
  }

  return artists.join(' • ');
}

const SongInfo = () => {
  const { currentSong, isPlaying, album } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      isPlaying: state.isPlaying,
      album: state.album,
    }),
    shallow,
  );

  const artistsText = useMemo(() => {
    return getArtistsText(currentSong?.artists);
  }, [currentSong?.artists]);

  if (!currentSong) {
    return null;
  }

  // Inside a playlist the "album" is the playlist itself: only the year of the song's own album
  const isAlbumContext = !!album && album.id === currentSong.albumId;
  const subtitle = [
    artistsText,
    isAlbumContext ? album?.title : undefined,
    isAlbumContext ? album?.year : currentSong.year,
  ]
    .filter(Boolean)
    .join(SEPARATOR);

  return (
    <FlexBox direction="column" align="center" className="max-w-[30dvw]">
      <div className="relative inline-flex items-center justify-center">
        <AnimatedSoundBars isPlaying={isPlaying} />

        {/* A title that does not fit scrolls in a loop instead of being cut with "..." */}
        <h2 className="max-w-[30dvw] text-[2.6vh] font-semibold drop-shadow-lg">
          <MarqueeText text={currentSong.title} />
        </h2>
      </div>
      <span
        className="text-[1.8dvh] line-clamp-1 font-semibold text-center drop-shadow-lg"
        style={{
          color: 'var(--color-muted-foreground)',
        }}
      >
        {subtitle}
      </span>
      {!!currentSong.hasDolbyAtmos && (
        <DolbyAtmosBadge className="mt-[1dvh] text-white/90 drop-shadow-lg" height="1.8dvh" />
      )}
    </FlexBox>
  );
};

export default memo(SongInfo);
