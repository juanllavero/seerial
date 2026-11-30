import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';

type StackOptions = NonNullable<ComponentProps<typeof Stack.Screen>['options']>;

/** Stacks of the tabs: transparent headers that iOS 26 renders with Liquid Glass */
export const TAB_STACK_OPTIONS = {
  headerTransparent: true,
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal',
} satisfies StackOptions;

/** Album, artist and playlist pages: the title is part of the page itself */
export const DETAIL_SCREEN_OPTIONS = {
  title: '',
  headerTransparent: true,
} satisfies StackOptions;
