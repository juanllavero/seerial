import type { MusicTrack } from '@seerial/domain';
import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import { downloads } from '@/shared/offline/download-manager';
import { useDownloadsStore } from '@/shared/offline/downloads-store';
import { collectionKey, type OfflineCollection } from '@/shared/offline/offline-db';
import { useSessionStore } from '@/shared/session/session-store';
import { colors } from '@/shared/theme/colors';

interface CollectionDownloadButtonProps {
  collection: Omit<OfflineCollection, 'trackIds' | 'downloadedAt'>;
  tracks: MusicTrack[];
}

/** Downloads an album or playlist to the device (or removes it), showing the progress */
export function CollectionDownloadButton({ collection, tracks }: CollectionDownloadButtonProps) {
  const user = useSessionStore((state) => state.user);
  const saved = useDownloadsStore(
    (state) => state.collections[collectionKey(collection.type, collection.id)],
  );
  const entries = useDownloadsStore((state) => state.tracks);

  const { done, total } = useMemo(() => {
    const ids = saved?.trackIds ?? [];
    return { done: ids.filter((id) => entries[id]?.state === 'done').length, total: ids.length };
  }, [saved, entries]);

  if (user?.type !== 'admin' && !user?.allowDownloads) return null;
  if (tracks.every((track) => track.source === 'catalog')) return null;

  const isComplete = !!saved && total > 0 && done === total;
  const isDownloading = !!saved && done < total;

  const onPress = () => {
    void Haptics.selectionAsync();
    if (!saved) {
      downloads.downloadCollection(collection, tracks);
      return;
    }
    Alert.alert('Eliminar descarga', `¿Eliminar «${collection.title}» de este iPhone?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => downloads.removeCollection(collection.type, collection.id),
      },
    ]);
  };

  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={styles.button}
      accessibilityLabel={saved ? 'Eliminar descarga' : 'Descargar'}
    >
      <SymbolView
        name={isComplete ? 'arrow.down.circle.fill' : 'arrow.down.circle'}
        size={24}
        tintColor={colors.accent}
      />
      {isDownloading && (
        <Text style={styles.progress}>
          {done}/{total}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 4,
  },
  progress: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accent,
    fontVariant: ['tabular-nums'],
  },
});
