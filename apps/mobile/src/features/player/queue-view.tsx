import { SymbolView } from 'expo-symbols';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { player } from '@/shared/player/player-controller';
import { type QueueItem, usePlayerStore } from '@/shared/player/player-store';
import { trackArtists } from '@/shared/utils/format';

export function QueueView() {
  const queue = usePlayerStore((state) => state.queue);
  const index = usePlayerStore((state) => state.index);
  const shuffle = usePlayerStore((state) => state.shuffle);
  const repeatMode = usePlayerStore((state) => state.repeatMode);
  const upcoming = queue.slice(index + 1);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>A continuación</Text>
        <View style={styles.toggles}>
          <Pressable
            onPress={() => void player.toggleShuffle()}
            style={[styles.toggle, shuffle && styles.toggleOn]}
          >
            <SymbolView name="shuffle" size={16} tintColor={shuffle ? 'black' : 'white'} />
          </Pressable>
          <Pressable
            onPress={() => void player.cycleRepeatMode()}
            style={[styles.toggle, repeatMode !== 'off' && styles.toggleOn]}
          >
            <SymbolView
              name={repeatMode === 'one' ? 'repeat.1' : 'repeat'}
              size={16}
              tintColor={repeatMode === 'off' ? 'white' : 'black'}
            />
          </Pressable>
        </View>
      </View>

      <FlatList
        data={upcoming}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No hay más canciones en la cola</Text>}
        renderItem={({ item, index: offset }: { item: QueueItem; index: number }) => (
          <Pressable
            onPress={() => void player.skipTo(index + 1 + offset)}
            onLongPress={() => void player.removeFromQueue(item.key)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <ArtworkImage src={item.coverSrc} size={44} radius={5} />
            <View style={styles.texts}>
              <Text numberOfLines={1} style={styles.rowTitle}>
                {item.title}
              </Text>
              <Text numberOfLines={1} style={styles.rowArtist}>
                {trackArtists(item)}
              </Text>
            </View>
          </Pressable>
        )}
      />
      <Text style={styles.hint}>Mantén pulsada una canción para quitarla de la cola</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: 'white',
  },
  toggles: {
    flexDirection: 'row',
    gap: 10,
  },
  toggle: {
    width: 36,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  toggleOn: {
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  list: {
    paddingBottom: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  pressed: {
    opacity: 0.6,
  },
  texts: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 16,
    color: 'white',
  },
  rowArtist: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
  },
  empty: {
    paddingVertical: 30,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.6)',
  },
  hint: {
    paddingVertical: 8,
    fontSize: 12,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.45)',
  },
});
