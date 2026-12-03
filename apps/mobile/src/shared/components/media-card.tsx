import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { colors } from '@/shared/theme/colors';

interface MediaCardProps {
  title: string;
  subtitle?: string;
  imageSrc: string | null | undefined;
  width: number;
  round?: boolean;
  placeholderSymbol?: 'music.note' | 'music.note.list' | 'music.mic';
  onPress: () => void;
}

/** Album / playlist / artist card: square cover with title and subtitle */
function MediaCardComponent({
  title,
  subtitle,
  imageSrc,
  width,
  round,
  placeholderSymbol,
  onPress,
}: MediaCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
    >
      <ArtworkImage
        src={imageSrc}
        size={width}
        radius={10}
        round={round}
        placeholderSymbol={placeholderSymbol}
      />
      <View style={[styles.texts, round && styles.centered]}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={1} style={styles.subtitle}>
            {subtitle}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

export const MediaCard = memo(MediaCardComponent);

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.6,
  },
  texts: {
    marginTop: 6,
    gap: 1,
  },
  centered: {
    alignItems: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.label,
  },
  subtitle: {
    fontSize: 13,
    color: colors.secondaryLabel,
  },
});
