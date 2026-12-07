import { memo, useEffect, useState } from 'react';
import { type StyleProp, StyleSheet, Text, type TextStyle, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/** Same as the desktop and web clients: speed (dp per second), pause at the start, gap (em) */
const SPEED = 55;
const START_DELAY_MS = 2000;
const GAP_EM = 3;
const MIN_DURATION_MS = 6000;
const DEFAULT_FONT_SIZE = 17;

/**
 * Text on one line. When it does not fit it scrolls from right to left in a loop (it goes out on
 * the left and comes in again on the right), instead of being cut with "...".
 */
function MarqueeText({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  const [containerWidth, setContainerWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const offset = useSharedValue(0);

  const gap = (StyleSheet.flatten(style)?.fontSize ?? DEFAULT_FONT_SIZE) * GAP_EM;
  const distance = textWidth + gap;
  const scrolls = containerWidth > 0 && textWidth > containerWidth + 1;

  useEffect(() => {
    cancelAnimation(offset);
    offset.value = 0;
    if (!scrolls) return;

    // The track holds the text twice, so the copy that comes in on the right is the one that went
    // out on the left. The pause is only before the first cycle.
    offset.value = withDelay(
      START_DELAY_MS,
      withRepeat(
        withTiming(-distance, {
          duration: Math.max(MIN_DURATION_MS, (distance / SPEED) * 1000),
          easing: Easing.linear,
        }),
        -1,
        false,
      ),
    );

    return () => cancelAnimation(offset);
  }, [scrolls, distance, offset]);

  const trackStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View
      style={styles.clip}
      onLayout={(event) => setContainerWidth(event.nativeEvent.layout.width)}
    >
      {/* The natural width of the text, measured where nothing limits it */}
      <View pointerEvents="none" style={styles.measure}>
        <Text
          style={[style, styles.natural]}
          onLayout={(event) => setTextWidth(event.nativeEvent.layout.width)}
        >
          {text}
        </Text>
      </View>

      {/* Always there, so the row keeps its height; it is hidden while the track scrolls */}
      <Text numberOfLines={1} style={[style, scrolls && styles.hidden]}>
        {text}
      </Text>

      {scrolls && (
        <Animated.View pointerEvents="none" style={[styles.track, trackStyle]}>
          <Text style={[style, { width: textWidth + 1 }]}>{text}</Text>
          <View style={{ width: gap }} />
          <Text style={[style, { width: textWidth + 1 }]}>{text}</Text>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
  measure: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 4000,
    opacity: 0,
  },
  natural: {
    alignSelf: 'flex-start',
  },
  hidden: {
    opacity: 0,
  },
  track: {
    position: 'absolute',
    top: 0,
    left: 0,
    flexDirection: 'row',
  },
});

export default memo(MarqueeText);
