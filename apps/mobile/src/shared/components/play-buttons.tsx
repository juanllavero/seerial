import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/shared/theme/colors';

interface PlayButtonsProps {
  onPlay: () => void;
  onShuffle: () => void;
  disabled?: boolean;
}

/** "Play" and "Shuffle" buttons of album, playlist and artist pages */
export function PlayButtons({ onPlay, onShuffle, disabled }: PlayButtonsProps) {
  const press = (action: () => void) => () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    action();
  };

  return (
    <View style={styles.row}>
      <Pressable
        disabled={disabled}
        onPress={press(onPlay)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <SymbolView name="play.fill" size={15} tintColor={colors.accent} />
        <Text style={styles.label}>Reproducir</Text>
      </Pressable>
      <Pressable
        disabled={disabled}
        onPress={press(onShuffle)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <SymbolView name="shuffle" size={15} tintColor={colors.accent} />
        <Text style={styles.label}>Aleatorio</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 20,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 12,
    borderCurve: 'continuous',
    backgroundColor: colors.fill,
  },
  pressed: {
    opacity: 0.6,
  },
  label: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.accent,
  },
});
