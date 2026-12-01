/** biome-ignore-all lint/correctness/noReactNativeRawText: NativeTabs labels are rendered by the native tab bar, not by <Text> */
import { NativeTabs } from 'expo-router/native-tabs';
import { MiniPlayer } from '@/features/player/mini-player';
import { usePlayerStore } from '@/shared/player/player-store';
import { colors } from '@/shared/theme/colors';

export default function TabsLayout() {
  const hasTrack = usePlayerStore((state) => state.index >= 0 && state.queue.length > 0);

  return (
    <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown">
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} />
        <NativeTabs.Trigger.Label>Inicio</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="library">
        <NativeTabs.Trigger.Icon sf={{ default: 'square.stack', selected: 'square.stack.fill' }} />
        <NativeTabs.Trigger.Label>Biblioteca</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="search" role="search">
        <NativeTabs.Trigger.Icon sf="magnifyingglass" />
        <NativeTabs.Trigger.Label>Buscar</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      {hasTrack && (
        <NativeTabs.BottomAccessory>
          <MiniPlayer />
        </NativeTabs.BottomAccessory>
      )}
    </NativeTabs>
  );
}
