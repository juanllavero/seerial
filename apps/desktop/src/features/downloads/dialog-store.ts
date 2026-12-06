import { createWithEqualityFn } from 'zustand/traditional';
import type { DownloadQuality } from './types';

interface QualityRequest {
  title: string;
  /** Videos to be downloaded: their sizes are those of the options */
  videoIds: string[];
  start: (quality: DownloadQuality) => Promise<void>;
  /** Focus to give back when the dialog closes */
  focusKey?: string;
}

export const useDownloadDialogStore = createWithEqualityFn<{
  request: QualityRequest | null;
  error: string | null;
}>(() => ({ request: null, error: null }));

/** Asks for the quality, then downloads. */
export const askQuality = (request: QualityRequest) => useDownloadDialogStore.setState({ request });

export function reportDownloadError(error: unknown) {
  console.error('Could not download', error);
  const status = (error as { response?: { status?: number } }).response?.status;
  useDownloadDialogStore.setState({
    error: status === 403 ? 'downloadForbidden' : 'downloadFailed',
  });
}
