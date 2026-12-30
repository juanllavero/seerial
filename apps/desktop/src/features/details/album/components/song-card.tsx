import { formatTime, type LyricsTiming, type Song } from '@seerial/domain';
import { ChevronDown, ChevronUp, Tv } from 'lucide-react';
import { memo, useState } from 'react';
import { AnimatedSoundBars } from '@/features/music-player';
import { NavigationButton } from '@/shared/components/navigation';
import { Tertiary } from '@/shared/components/text';
import MarqueeText from '@/shared/components/text/marquee-text';
import AudioFormatBadge from '@/shared/components/ui/audio-format-badge';
import FlexBox from '@/shared/components/ui/flex-box';
import Image from '@/shared/components/ui/image';
import LyricsBadge from '@/shared/components/ui/lyrics-badge';

interface SongCardProps {
  song: Song;
  currentSongId?: string;
  focusedSongId?: string;
  isPlaying: boolean;
  /** Number shown instead of the track number (position inside a playlist). */
  displayNumber?: number;
  /** Shows the cover of the song before its title (playlists, where songs come from many albums). */
  showCover?: boolean;
  onClick: () => void;
  onFocus: () => void;
  onLongPress?: () => void;
  /** The row is being moved: up and down move it instead of the focus. */
  isReordering?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onReorderMove?: (direction: 'up' | 'down') => void;
  onNavigateToRelated?: () => void;
  /** Focus key; defaults to the song id. */
  focusKey?: string;
  /** Narrower title, for the queue panel. */
  compact?: boolean;
  hasMusicVideo?: boolean;
  /** How its lyrics are synced; undefined when it has none */
  lyricsTiming?: LyricsTiming;
}

/** Focused: a title that does not fit scrolls instead of being cut. */
function SongTitle({
  title,
  focused,
  compact,
}: {
  title: string;
  focused: boolean;
  compact: boolean;
}) {
  const maxWidth = compact ? 'max-w-[26dvh]' : 'max-w-[70dvh]';

  if (!focused) {
    return <Tertiary className={`text-current! truncate ${maxWidth}`}>{title}</Tertiary>;
  }

  return (
    <div className={`min-w-0 ${maxWidth}`}>
      <MarqueeText text={title} className="font-medium text-[1.9vh]" />
    </div>
  );
}

function SongCard({
  song,
  currentSongId,
  focusedSongId,
  isPlaying,
  displayNumber,
  showCover,
  onClick,
  onFocus,
  onLongPress,
  isReordering = false,
  canMoveUp = false,
  canMoveDown = false,
  onReorderMove,
  onNavigateToRelated,
  focusKey,
  compact = false,
  hasMusicVideo = false,
  lyricsTiming,
}: SongCardProps) {
  const isCurrentSong = currentSongId === song.id;
  const [isFocused, setIsFocused] = useState(false);

  return (
    <NavigationButton
      customKey={focusKey ?? song.id}
      // In the details of an album, transparent until it has the focus
      variant="ghost"
      // In the queue, a row of the menu
      menuLook={compact}
      className={`w-full shrink-0 justify-start ${compact ? 'h-[7dvh] rounded-[1.4dvh]' : 'h-[6.7dvh] max-h-none! rounded-xl! px-0! py-0!'} ${isReordering ? 'ring-4 ring-(--app-color) ring-inset' : ''}`}
      onClick={onClick}
      onLongPress={onLongPress}
      onFocus={onFocus}
      onFocusChange={setIsFocused}
      onArrowPress={
        isReordering
          ? (direction) => {
              if (direction === 'up' || direction === 'down') onReorderMove?.(direction);
              return false;
            }
          : onNavigateToRelated
            ? (direction) => {
                if (direction === 'down') {
                  onNavigateToRelated();
                  return false;
                }
                return true;
              }
            : undefined
      }
    >
      <FlexBox
        gap={1.5}
        justify="space-between"
        align="center"
        padding={compact ? '0 1.8dvh' : '0 2.6dvh 0 3.7dvh'}
        width={'100%'}
      >
        {/* Takes what the duration leaves, so a long title is cut instead of pushing it out */}
        <FlexBox gap={1.5} align="center" items="center" className="relative min-w-0 flex-1">
          <FlexBox
            justify="center"
            items="center"
            width={compact ? '1dvh' : '2.4dvh'}
            className="shrink-0"
          >
            {isCurrentSong ? (
              <AnimatedSoundBars
                isPlaying={isPlaying}
                isSelected={!compact && focusedSongId === song.id}
                translate={false}
              />
            ) : (
              <Tertiary className="text-current! opacity-50">
                {displayNumber ?? song.trackNumber}
              </Tertiary>
            )}
          </FlexBox>
          {showCover && (
            <Image
              url={song.coverSrc ?? ''}
              aspectRatio="1/1"
              width={compact ? '6dvh' : '5dvh'}
              height={compact ? '6dvh' : '5dvh'}
              tmdbSize="w185"
              className="shrink-0 rounded-md"
            />
          )}
          <SongTitle title={song.title} focused={isFocused} compact={compact} />
          {/* Lowered so the baseline of the logo matches the title's: its box includes the
              descender of the "y", which leaves the wordmark high when the boxes are centered */}
          <FlexBox
            align="center"
            className="shrink-0 empty:hidden!"
            style={song.hasDolbyAtmos ? { position: 'relative', top: '0.3dvh' } : undefined}
          >
            <AudioFormatBadge
              hasDolbyAtmos={song.hasDolbyAtmos}
              audioQuality={song.audioQuality}
              height="1.2dvh"
            />
          </FlexBox>
          <LyricsBadge timing={lyricsTiming} height="1.2dvh" />
          {hasMusicVideo && <Tv size="1.8dvh" className="shrink-0 opacity-70" />}
        </FlexBox>
        <FlexBox gap={1.5} align="center" items="center" className="shrink-0">
          {isReordering && (
            <FlexBox gap={0.5} align="center" items="center">
              <ChevronUp size="2.5dvh" className={canMoveUp ? '' : 'opacity-25'} />
              <ChevronDown size="2.5dvh" className={canMoveDown ? '' : 'opacity-25'} />
            </FlexBox>
          )}
          <Tertiary className="text-current! opacity-50">
            {song.duration ? formatTime(song.duration) : ''}
          </Tertiary>
        </FlexBox>
      </FlexBox>
    </NavigationButton>
  );
}

export default memo(SongCard);
