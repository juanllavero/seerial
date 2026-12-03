import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/shared/theme/colors';

interface BadgeProps {
  label: string;
  tone?: 'neutral' | 'light';
}

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  return (
    <View style={[styles.badge, tone === 'light' && styles.light]}>
      <Text style={[styles.text, tone === 'light' && styles.lightText]}>{label}</Text>
    </View>
  );
}

export function AtmosBadge({ tone }: { tone?: BadgeProps['tone'] }) {
  return <Badge label="Dolby Atmos" tone={tone} />;
}

export function LosslessBadge({ tone }: { tone?: BadgeProps['tone'] }) {
  return <Badge label="Lossless" tone={tone} />;
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    backgroundColor: colors.fill,
  },
  light: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
    color: colors.secondaryLabel,
  },
  lightText: {
    color: 'rgba(255,255,255,0.85)',
  },
});
