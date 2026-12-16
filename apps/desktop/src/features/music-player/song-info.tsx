import { useMusicStore } from '@seerial/stores';
import { memo, useMemo } from 'react';
import { shallow } from 'zustand/shallow';
import MarqueeText from '@/shared/components/text/marquee-text';
import AudioFormatBadge from '@/shared/components/ui/audio-format-badge';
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
  const { currentSong, isPlaying, album, isAtmosEnabled } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      isAtmosEnabled: state.isAtmosEnabled,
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
      {/* The bars take their own room to the left of the title (it has the rest of the width) */}
      <div className="flex max-w-full min-w-0 items-center justify-center">
        <AnimatedSoundBars isPlaying={isPlaying} inline />

        {/* A title that does not fit scrolls in a loop instead of being cut with "..." */}
        <h2 className="min-w-0 max-w-full text-[2.6vh] font-semibold drop-shadow-lg">
          <MarqueeText text={currentSong.title} />
        </h2>
      </div>
      {/* The same for the subtitle */}
      <div
        className="max-w-full min-w-0 text-[1.8dvh] font-semibold drop-shadow-lg"
        style={{ color: 'var(--color-muted-foreground)' }}
      >
        <MarqueeText text={subtitle} />
      </div>
      {/* What is playing: a song with an Atmos version plays its original while Atmos is off */}
      <AudioFormatBadge
        hasDolbyAtmos={currentSong.hasDolbyAtmos && (!currentSong.atmosFileSrc || isAtmosEnabled)}
        audioQuality={currentSong.audioQuality}
        className="mt-[1dvh] text-white/90 drop-shadow-lg"
        height="1.8dvh"
      />
    </FlexBox>
  );
};

export default memo(SongInfo);
