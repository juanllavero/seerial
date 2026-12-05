import { useEffect } from 'react';
import { createWithEqualityFn } from 'zustand/traditional';

interface BackgroundMediaState {
  /** Contents whose theme video or music may play, by preference: `season,series` or `movie` */
  candidates: string;
  setCandidates: (candidates: string) => void;
}

export const useBackgroundMediaStore = createWithEqualityFn<BackgroundMediaState>((set) => ({
  candidates: '',
  setCandidates: (candidates) => set({ candidates }),
}));

/** Plays the theme of the first of these contents that has one, while the page is open */
export function useBackgroundMedia(...ids: Array<string | null | undefined>) {
  const setCandidates = useBackgroundMediaStore((state) => state.setCandidates);
  const candidates = ids.filter(Boolean).join(',');

  useEffect(() => {
    setCandidates(candidates);
  }, [candidates, setCandidates]);

  // Only on leaving: between two seasons the same theme goes on playing
  useEffect(() => () => setCandidates(''), [setCandidates]);
}
