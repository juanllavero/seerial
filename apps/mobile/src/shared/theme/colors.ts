// biome-ignore lint/correctness/useReactNativePlatformComponents: the app targets iOS first
import { DynamicColorIOS, PlatformColor } from 'react-native';

/** Seerial blue (`--app-color` of the web). For fills and for screens that are always dark */
export const ACCENT = '#8edce6';
/** Text and icons drawn on top of an ACCENT fill */
export const ON_ACCENT = '#06282d';

/** iOS semantic colors: they follow light/dark mode automatically */
export const colors = {
  /** Accent for text and icons: darker in light mode, where the Seerial blue is unreadable */
  accent: DynamicColorIOS({ light: '#0e7c8a', dark: ACCENT }),
  label: PlatformColor('label'),
  secondaryLabel: PlatformColor('secondaryLabel'),
  tertiaryLabel: PlatformColor('tertiaryLabel'),
  background: PlatformColor('systemBackground'),
  groupedBackground: PlatformColor('systemGroupedBackground'),
  secondaryBackground: PlatformColor('secondarySystemBackground'),
  separator: PlatformColor('separator'),
  fill: PlatformColor('tertiarySystemFill'),
};
