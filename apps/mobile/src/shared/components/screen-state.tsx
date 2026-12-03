import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/shared/theme/colors';

export function LoadingState() {
  return (
    <View style={styles.container}>
      <ActivityIndicator />
    </View>
  );
}

interface MessageStateProps {
  title: string;
  message?: string;
  symbol?: 'exclamationmark.triangle' | 'music.note' | 'magnifyingglass' | 'wifi.slash';
  actionLabel?: string;
  onAction?: () => void;
}

export function MessageState({
  title,
  message,
  symbol = 'music.note',
  actionLabel,
  onAction,
}: MessageStateProps) {
  return (
    <View style={styles.container}>
      <SymbolView name={symbol} size={40} tintColor={colors.tertiaryLabel} />
      <Text style={styles.title}>{title}</Text>
      {!!message && <Text style={styles.message}>{message}</Text>}
      {!!actionLabel && !!onAction && (
        <Pressable onPress={onAction} style={styles.button}>
          <Text style={styles.buttonText}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string | null;
  onRetry?: () => void;
}) {
  return (
    <MessageState
      symbol="exclamationmark.triangle"
      title="No se pudo cargar"
      message={message ?? undefined}
      actionLabel={onRetry ? 'Reintentar' : undefined}
      onAction={onRetry}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
    minHeight: 300,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.label,
    textAlign: 'center',
  },
  message: {
    fontSize: 15,
    color: colors.secondaryLabel,
    textAlign: 'center',
  },
  button: {
    marginTop: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: colors.fill,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.accent,
  },
});
