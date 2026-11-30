import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { type ArtworkSize, artworkSource } from '@/shared/images/artwork';
import { colors } from '@/shared/theme/colors';

interface ArtworkImageProps {
  src: string | null | undefined;
  /** Rendered size in points */
  size: number;
  /** Requested resolution; defaults to twice the rendered size */
  resolution?: ArtworkSize;
  radius?: number;
  round?: boolean;
  placeholderSymbol?: 'music.note' | 'music.note.list' | 'music.mic';
  style?: StyleProp<ViewStyle>;
}

function pickResolution(size: number): ArtworkSize {
  const pixels = size * 3;
  if (pixels <= 120) return 120;
  if (pixels <= 300) return 300;
  if (pixels <= 600) return 600;
  return 1000;
}

export function ArtworkImage({
  src,
  size,
  resolution,
  radius = 8,
  round = false,
  placeholderSymbol = 'music.note',
  style,
}: ArtworkImageProps) {
  const source = artworkSource(src, resolution ?? pickResolution(size));
  const borderRadius = round ? size / 2 : radius;

  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius }, style]}>
      {source ? (
        <Image
          source={source}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          cachePolicy="disk"
          recyclingKey={src ?? undefined}
        />
      ) : (
        <SymbolView name={placeholderSymbol} size={size * 0.4} tintColor={colors.tertiaryLabel} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
  },
});
