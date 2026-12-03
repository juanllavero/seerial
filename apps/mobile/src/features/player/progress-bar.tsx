import { useRef, useState } from 'react';
import { type LayoutChangeEvent, PanResponder, StyleSheet, Text, View } from 'react-native';
import { formatDuration } from '@/shared/utils/format';

interface ProgressBarProps {
  positionMs: number;
  durationMs: number;
  onSeek: (positionMs: number) => void;
  center?: React.ReactNode;
}

/** Scrubber of the full player: drag anywhere on the bar to seek */
export function ProgressBar({ positionMs, durationMs, onSeek, center }: ProgressBarProps) {
  const widthRef = useRef(1);
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const dragRatioRef = useRef<number | null>(null);
  const durationRef = useRef(durationMs);
  durationRef.current = durationMs;
  const onSeekRef = useRef(onSeek);
  onSeekRef.current = onSeek;

  const ratioAt = (x: number) => Math.min(Math.max(x / widthRef.current, 0), 1);
  const setRatio = (ratio: number | null) => {
    dragRatioRef.current = ratio;
    setDragRatio(ratio);
  };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => setRatio(ratioAt(event.nativeEvent.locationX)),
      onPanResponderMove: (event) => setRatio(ratioAt(event.nativeEvent.locationX)),
      onPanResponderRelease: () => {
        if (dragRatioRef.current !== null)
          onSeekRef.current(dragRatioRef.current * durationRef.current);
        setRatio(null);
      },
      onPanResponderTerminate: () => setRatio(null),
    }),
  ).current;

  const ratio = dragRatio ?? (durationMs > 0 ? Math.min(positionMs / durationMs, 1) : 0);
  const shownPosition = dragRatio === null ? positionMs : dragRatio * durationMs;
  const dragging = dragRatio !== null;

  return (
    <View>
      <View
        {...responder.panHandlers}
        onLayout={(event: LayoutChangeEvent) => {
          widthRef.current = event.nativeEvent.layout.width || 1;
        }}
        style={styles.touchArea}
      >
        <View style={[styles.track, dragging && styles.trackDragging]}>
          <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        </View>
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{formatDuration(shownPosition / 1000)}</Text>
        <View style={styles.center}>{center}</View>
        <Text style={styles.time}>
          -{formatDuration(Math.max(durationMs - shownPosition, 0) / 1000)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  touchArea: {
    height: 28,
    justifyContent: 'center',
  },
  track: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  trackDragging: {
    height: 11,
    borderRadius: 6,
  },
  fill: {
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  times: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  time: {
    minWidth: 48,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.6)',
    fontVariant: ['tabular-nums'],
  },
});
