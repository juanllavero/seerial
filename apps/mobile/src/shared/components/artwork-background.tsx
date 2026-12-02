import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ArtworkGradient } from '@/shared/components/artwork-gradient';
import { colors } from '@/shared/theme/colors';

/** Album and artist pages: the colors of the cover behind the content */
export function ArtworkBackground({
  src,
  children,
}: {
  src: string | null | undefined;
  children: ReactNode;
}) {
  return (
    // Not flattened, so the gradient is a child of this view: drawn over its background
    <View collapsable={false} style={styles.screen}>
      {children}
      {/* After the content: native headers and tab bar look for the scroll view first */}
      <ArtworkGradient src={src} tone="adaptive" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
});
