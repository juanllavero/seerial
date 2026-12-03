import { Stack } from 'expo-router';
import { DETAIL_SCREEN_OPTIONS, TAB_STACK_OPTIONS } from '@/shared/navigation/stack-options';

export default function LibraryLayout() {
  return (
    <Stack screenOptions={TAB_STACK_OPTIONS}>
      <Stack.Screen name="index" options={{ title: 'Biblioteca', headerLargeTitle: true }} />
      <Stack.Screen name="playlists" options={{ title: 'Playlists', headerLargeTitle: true }} />
      <Stack.Screen name="artists" options={{ title: 'Artistas', headerLargeTitle: true }} />
      <Stack.Screen name="albums" options={{ title: 'Álbumes', headerLargeTitle: true }} />
      <Stack.Screen name="songs" options={{ title: 'Canciones', headerLargeTitle: true }} />
      <Stack.Screen
        name="downloaded/index"
        options={{ title: 'Descargado', headerLargeTitle: true }}
      />
      <Stack.Screen name="downloaded/playlists" options={{ title: 'Playlists' }} />
      <Stack.Screen name="downloaded/artists" options={{ title: 'Artistas' }} />
      <Stack.Screen name="downloaded/albums" options={{ title: 'Álbumes' }} />
      <Stack.Screen name="downloaded/songs" options={{ title: 'Canciones' }} />
      <Stack.Screen name="downloaded/album/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="downloaded/artist/[id]" />
      <Stack.Screen name="downloaded/playlist/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="album/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="artist/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="playlist/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="catalog-album/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="catalog-artist/[id]" options={DETAIL_SCREEN_OPTIONS} />
    </Stack>
  );
}
