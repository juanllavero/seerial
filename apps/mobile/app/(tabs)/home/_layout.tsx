import { Stack } from 'expo-router';
import { DETAIL_SCREEN_OPTIONS, TAB_STACK_OPTIONS } from '@/shared/navigation/stack-options';

export default function HomeLayout() {
  return (
    <Stack screenOptions={TAB_STACK_OPTIONS}>
      <Stack.Screen name="index" options={{ title: 'Inicio', headerLargeTitle: true }} />
      <Stack.Screen name="album/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="artist/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="playlist/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="catalog-album/[id]" options={DETAIL_SCREEN_OPTIONS} />
      <Stack.Screen name="catalog-artist/[id]" options={DETAIL_SCREEN_OPTIONS} />
    </Stack>
  );
}
