import { API, api } from '@seerial/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useColorScheme } from 'react-native';
import { kv } from '@/shared/storage/kv';

/** Lightness of the colors in light mode, so the dark system labels stay readable */
const LIGHT_TONE = { minLight: 0.82, maxLight: 0.9 };

const NO_COLORS: string[] = [];

/**
 * Colors of a cover for the gradient of a page or of the player: the ones the server gives the
 * desktop client. `dark` is for white text; `adaptive` follows light/dark mode. Colors already
 * seen are kept, so they also work without the server.
 */
export function useArtworkColors(
  src: string | null | undefined,
  tone: 'dark' | 'adaptive',
): { colors: string[]; baseColor: string } {
  const light = useColorScheme() !== 'dark' && tone === 'adaptive';
  const storageKey = `seerial.artworkColors.${light ? 'light' : 'dark'}.${src}`;

  const { data } = useQuery({
    queryKey: ['artwork-colors', src, light],
    enabled: !!src,
    staleTime: Number.POSITIVE_INFINITY,
    initialData: () => kv.getJson<string[] | null>(storageKey, null) ?? undefined,
    // The colors of the previous cover stay until the new ones arrive
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const image = /^https?:\/\//i.test(src ?? '') ? { url: src } : { localPath: src };
      // `api.get` already unwraps the response envelope
      const result = await api.get<{ colors?: string[] } | null>(API.images.colors, {
        ...image,
        ...(light ? LIGHT_TONE : {}),
      });
      if (!result?.colors?.length) throw new Error('The server returned no colors');
      kv.setJson(storageKey, result.colors);
      return result.colors;
    },
  });

  return { colors: (src && data) || NO_COLORS, baseColor: light ? '#ffffff' : '#000000' };
}
