import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { player } from '@/shared/player/player-controller';
import { selectCurrentTrack, selectIsPlaying, usePlayerStore } from '@/shared/player/player-store';
import { colors } from '@/shared/theme/colors';
import { trackArtists } from '@/shared/utils/format';

/**
 * Mini player shown above the tab bar (iOS 26 bottom accessory). iOS renders it twice, one per
 * placement, so it keeps no state of its own: everything comes from the player store.
 */
export function MiniPlayer() {
  const router = useRouter();
  const placement = NativeTabs.BottomAccessory.usePlacement();
  const track = usePlayerStore(selectCurrentTrack);
  const isPlaying = usePlayerStore(selectIsPlaying);
  const isLoading = usePlayerStore(
    (state) => state.state === 'loading' || state.state === 'buffering',
  );

  if (!track) return null;
  const inline = placement === 'inline';

  const tap = (action: () => unknown) => () => {
    void Haptics.selectionAsync();
    void action();
  };

  return (
    <Pressable
      onPress={() => router.push('/player')}
      style={[styles.container, inline && styles.inline]}
      accessibilityRole="button"
      accessibilityLabel={`Reproduciendo ${track.title}. Abrir reproductor`}
    >
      <ArtworkImage src={track.coverSrc} size={inline ? 28 : 36} radius={inline ? 5 : 7} />
      <View style={styles.texts}>
        <Text numberOfLines={1} style={styles.title}>
          {track.title}
        </Text>
        {!inline && (
          <Text numberOfLines={1} style={styles.artist}>
            {trackArtists(track)}
          </Text>
        )}
      </View>
      <Pressable hitSlop={10} onPress={tap(player.togglePlayback)} style={styles.button}>
        {isLoading ? (
          <ActivityIndicator />
        ) : (
          <SymbolView
            name={isPlaying ? 'pause.fill' : 'play.fill'}
            size={inline ? 18 : 22}
            tintColor={colors.label}
          />
        )}
      </Pressable>
      {!inline && (
        <Pressable hitSlop={10} onPress={tap(player.next)} style={styles.button}>
          <SymbolView name="forward.fill" size={22} tintColor={colors.label} />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  inline: {
    gap: 8,
    paddingHorizontal: 8,
  },
  texts: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.label,
  },
  artist: {
    fontSize: 13,
    color: colors.secondaryLabel,
  },
  button: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
