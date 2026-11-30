import { PlatformColor } from 'react-native';

/** Accent of the app (the red-pink of Apple Music) */
export const ACCENT = '#FA2D48';

/** iOS semantic colors: they follow light/dark mode automatically */
export const colors = {
  accent: ACCENT,
  label: PlatformColor('label'),
  secondaryLabel: PlatformColor('secondaryLabel'),
  tertiaryLabel: PlatformColor('tertiaryLabel'),
  background: PlatformColor('systemBackground'),
  groupedBackground: PlatformColor('systemGroupedBackground'),
  secondaryBackground: PlatformColor('secondarySystemBackground'),
  separator: PlatformColor('separator'),
  fill: PlatformColor('tertiarySystemFill'),
};
