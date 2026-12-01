import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useArtworkGradient } from '@/shared/images/use-artwork-gradient';

const FADE_MS = 700;

interface Layer {
  id: number;
  gradient: string;
  baseColor: string;
}

/**
 * Fills its parent with the gradient of a cover. It fades in when it arrives, and a new cover
 * fades in over the previous one, which stays until it is covered.
 */
export function ArtworkGradient({
  src,
  tone,
}: {
  src: string | null | undefined;
  tone: 'dark' | 'adaptive';
}) {
  const { gradient, baseColor } = useArtworkGradient(src, tone);
  /** Bottom to top */
  const [layers, setLayers] = useState<Layer[]>([]);

  useEffect(() => {
    setLayers((current) => {
      if (!gradient) return [];
      const top = current.at(-1);
      if (top?.gradient === gradient && top.baseColor === baseColor) return current;
      return [...current, { id: (top?.id ?? 0) + 1, gradient, baseColor }];
    });
  }, [gradient, baseColor]);

  // Once the top one is opaque, the ones below can go
  useEffect(() => {
    if (layers.length < 2) return;
    const timer = setTimeout(() => setLayers((current) => current.slice(-1)), FADE_MS + 50);
    return () => clearTimeout(timer);
  }, [layers]);

  return layers.map((layer) => (
    <Animated.View
      key={layer.id}
      entering={FadeIn.duration(FADE_MS)}
      pointerEvents="none"
      style={[styles.layer, { backgroundColor: layer.baseColor, backgroundImage: layer.gradient }]}
    />
  ));
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    // Behind the content even when rendered after it
    zIndex: -1,
  },
});
