import type { MusicPlaylistSummary } from '@seerial/domain';
import { StyleSheet, View } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { colors } from '@/shared/theme/colors';

/** Cover of a playlist: its own image, or a collage of up to 4 album covers */
export function PlaylistCover({
  playlist,
  size,
}: {
  playlist: MusicPlaylistSummary;
  size: number;
}) {
  if (playlist.coverSrc || playlist.images.length < 4) {
    return (
      <ArtworkImage
        src={playlist.coverSrc ?? playlist.images[0]}
        size={size}
        radius={10}
        placeholderSymbol="music.note.list"
      />
    );
  }

  const half = size / 2;
  return (
    <View style={[styles.grid, { width: size, height: size }]}>
      {playlist.images.slice(0, 4).map((image) => (
        <ArtworkImage key={image} src={image} size={half} radius={0} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderRadius: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
    backgroundColor: colors.fill,
  },
});
