import type { CatalogTrack, MusicDownloadState } from '@seerial/domain';
import { SymbolView } from 'expo-symbols';
import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { colors } from '@/shared/theme/colors';
import { formatDuration, joinArtists } from '@/shared/utils/format';

interface CatalogTrackRowProps {
  track: CatalogTrack;
  variant?: 'artwork' | 'number';
  isCurrent?: boolean;
  /** Live state of the "Add to library" job (overrides the one of the search result) */
  jobState?: MusicDownloadState | null;
  canAdd?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  onAdd?: () => void;
}

function AddState({
  inLibrary,
  state,
  canAdd,
  onAdd,
}: {
  inLibrary: boolean;
  state: MusicDownloadState | null | undefined;
  canAdd?: boolean;
  onAdd?: () => void;
}) {
  if (inLibrary || state === 'done') {
    return <SymbolView name="checkmark.circle.fill" size={20} tintColor={colors.tertiaryLabel} />;
  }
  if (state && state !== 'failed') return <ActivityIndicator size="small" />;
  if (!canAdd || !onAdd) return null;
  return (
    <Pressable onPress={onAdd} hitSlop={12} accessibilityLabel="Añadir a la biblioteca">
      <SymbolView
        name={state === 'failed' ? 'exclamationmark.arrow.circlepath' : 'plus.circle'}
        size={22}
        tintColor={colors.accent}
      />
    </Pressable>
  );
}

function CatalogTrackRowComponent({
  track,
  variant = 'artwork',
  isCurrent,
  jobState,
  canAdd,
  onPress,
  onLongPress,
  onAdd,
}: CatalogTrackRowProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${track.title}, ${joinArtists(track.artists)}`}
    >
      {variant === 'artwork' ? (
        <ArtworkImage src={track.coverUrl} size={48} radius={6} />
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
          {track.explicit && <Text style={styles.explicit}>E</Text>}
          <Text numberOfLines={1} style={styles.subtitle}>
            {joinArtists(track.artists)}
            {variant === 'artwork' ? ` · ${formatDuration(track.duration)}` : ''}
          </Text>
        </View>
      </View>

      <AddState
        inLibrary={!!track.libraryMatch}
        state={jobState ?? track.downloadState}
        canAdd={canAdd}
        onAdd={onAdd}
      />
    </Pressable>
  );
}

export const CatalogTrackRow = memo(CatalogTrackRowComponent);

const styles = StyleSheet.create({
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
  explicit: {
    fontSize: 9,
    fontWeight: '800',
    color: colors.background,
    backgroundColor: colors.secondaryLabel,
    borderRadius: 2,
    paddingHorizontal: 3,
    overflow: 'hidden',
  },
  subtitle: {
    flexShrink: 1,
    fontSize: 13,
    color: colors.secondaryLabel,
  },
});
