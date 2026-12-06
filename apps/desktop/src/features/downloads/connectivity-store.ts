import { createWithEqualityFn } from 'zustand/traditional';

/** The server cannot be reached and there are downloads to show instead. */
export const useConnectivityStore = createWithEqualityFn<{ offline: boolean }>(() => ({
  offline: false,
}));
