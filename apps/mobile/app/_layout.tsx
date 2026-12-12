import { seerialQueryClient } from '@seerial/api';
import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import { PlayerBridge } from '@/shared/player/player-bridge';
import { isSignedIn, useSessionStore } from '@/shared/session/session-store';
import { setupApiClient } from '@/shared/session/setup-api';
import { colors } from '@/shared/theme/colors';

setupApiClient();

export default function RootLayout() {
  const scheme = useColorScheme();
  const signedIn = useSessionStore(isSignedIn);
  const baseTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...baseTheme, colors: { ...baseTheme.colors, primary: colors.accent } };

  return (
    <QueryClientProvider client={seerialQueryClient}>
      <ThemeProvider value={theme}>
        {signedIn && <PlayerBridge />}
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="player"
              options={{
                // Transparent: the screen below stays on screen, so it shows while the player is
                // dragged down
                presentation: 'transparentModal',
                animation: 'slide_from_bottom',
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
            <Stack.Screen
              name="settings"
              options={{ presentation: 'modal', headerShown: true, title: 'Ajustes' }}
            />
          </Stack.Protected>
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="connect" />
          </Stack.Protected>
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
