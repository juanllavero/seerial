import type { MusicTrack } from '@seerial/domain';
import { SymbolView } from 'expo-symbols';
import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { useDownloadsStore } from '@/shared/offline/downloads-store';
import { colors } from '@/shared/theme/colors';
import { formatDuration, trackArtists } from '@/shared/utils/format';

interface SongRowProps {
  track: MusicTrack;
  /** Shows the track number instead of the cover (album pages) */
  variant?: 'artwork' | 'number';
  isCurrent?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}

function SongRowComponent({
  track,
  variant = 'artwork',
  isCurrent,
  onPress,
  onLongPress,
}: SongRowProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${track.title}, ${trackArtists(track)}`}
    >
      {variant === 'artwork' ? (
        <ArtworkImage src={track.coverSrc} size={48} radius={6} />
      ) : (
        <View style={styles.number}>
          {isCurrent ? (
            <SymbolView name="waveform" size={15} tintColor={colors.accent} />
          ) : (
            <Text style={styles.numberText}>{track.trackNumber || ''}</Text>
          )}
        </View>
      )}

      <View style={styles.texts}>
        <Text numberOfLines={1} style={[styles.title, isCurrent && styles.current]}>
          {track.title}
        </Text>
        <View style={styles.subtitleRow}>
          {!!track.explicit && <Text style={styles.explicit}>E</Text>}
          <DownloadIndicator trackId={track.id} />
          {track.hasDolbyAtmos && (
            <SymbolView
              name="dot.radiowaves.left.and.right"
              size={11}
              tintColor={colors.secondaryLabel}
            />
          )}
          <Text numberOfLines={1} style={styles.subtitle}>
            {trackArtists(track)}
          </Text>
        </View>
      </View>

      <Text style={styles.duration}>{formatDuration(track.duration)}</Text>
    </Pressable>
  );
}

/** Arrow when the song is on the device, spinner while it downloads */
function DownloadIndicator({ trackId }: { trackId: string }) {
  const state = useDownloadsStore((store) => store.tracks[trackId]?.state);
  if (state === 'done') {
    return <SymbolView name="arrow.down.circle.fill" size={12} tintColor={colors.secondaryLabel} />;
  }
  if (state === 'queued' || state === 'downloading')
    return <ActivityIndicator size="small" style={styles.spinner} />;
  return null;
}

export const SongRow = memo(SongRowComponent);

const styles = StyleSheet.create({
  explicit: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.background,
    backgroundColor: colors.secondaryLabel,
    borderRadius: 2,
    paddingHorizontal: 3,
    overflow: 'hidden',
  },
  spinner: {
    transform: [{ scale: 0.6 }],
    width: 12,
    height: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 7,
  },
  pressed: {
    backgroundColor: colors.fill,
  },
  number: {
    width: 24,
    alignItems: 'center',
  },
  numberText: {
    fontSize: 15,
    color: colors.secondaryLabel,
    fontVariant: ['tabular-nums'],
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    color: colors.label,
  },
  current: {
    color: colors.accent,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  subtitle: {
    flexShrink: 1,
    fontSize: 13,
    color: colors.secondaryLabel,
  },
  duration: {
    fontSize: 13,
    color: colors.tertiaryLabel,
    fontVariant: ['tabular-nums'],
  },
});
