import { processColor, StyleSheet } from 'react-native';
import { useArtworkColors } from '@/shared/images/use-artwork-colors';
import { BackdropView } from '../../../modules/seerial-player';

/**
 * Fills its parent with the gradient of a cover, behind the content. It fades in when the colors
 * arrive, and the ones of a new cover fade in over the previous ones.
 */
export function ArtworkGradient({
  src,
  tone,
}: {
  src: string | null | undefined;
  tone: 'dark' | 'adaptive';
}) {
  const { colors, baseColor } = useArtworkColors(src, tone);

  return (
    <BackdropView
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      // Native views take colors already processed: they don't parse CSS functions
      colors={colors.map((color) => processColor(color) as number)}
      baseColor={processColor(baseColor) as number}
    />
  );
}
