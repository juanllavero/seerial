import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { animatedArtworkSource } from '@/shared/images/artwork';
import { LoopingVideoView } from '../../../modules/seerial-player';

interface AnimatedArtworkProps {
  /** Album folder on the server; null shows the still cover */
  folder: string | null;
  coverSrc: string | null | undefined;
  size: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animated album cover (looping, muted video) over the still cover, which stays visible while the
 * video loads or when the album has none.
 */
export function AnimatedArtwork({
  folder,
  coverSrc,
  size,
  radius = 12,
  style,
}: AnimatedArtworkProps) {
  const source = folder ? animatedArtworkSource(folder) : null;

  return (
    <View style={[{ width: size, height: size, borderRadius: radius }, styles.frame, style]}>
      <ArtworkImage src={coverSrc} size={size} radius={radius} resolution={1000} />
      {!!source && <LoopingVideoView source={source} style={StyleSheet.absoluteFill} />}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
});
