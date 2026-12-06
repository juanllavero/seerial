import { useDownloadsStore } from './catalog';
import type { DownloadEntry } from './types';

/** `done`, `error`, the percentage of what is on its way, or null when nothing was asked for. */
export type DownloadSummary = 'done' | 'error' | number | null;

export function summarize(entries: Record<string, DownloadEntry>, keys: string[]): DownloadSummary {
  const asked = keys.map((key) => entries[key]).filter(Boolean);
  if (!asked.length) return null;
  if (asked.every((entry) => entry.status === 'done')) return 'done';
  if (asked.every((entry) => entry.status === 'done' || entry.status === 'error')) return 'error';

  // A conversion on the server goes before the download itself
  const total = asked.reduce((sum, entry) => {
    if (entry.status === 'done') return sum + 1;
    const half = entry.quality === 'original' ? 0 : 0.5;
    if (entry.status === 'converting') return sum + entry.progress * 0.5;
    if (entry.status === 'downloading') return sum + half + entry.progress * (1 - half);
    return sum;
  }, 0);
  return Math.floor((total / asked.length) * 100);
}

export const useDownloadSummary = (keys: string[]) =>
  useDownloadsStore((state) => summarize(state.catalog.entries, keys));
