import { artistKey, titleKey } from '@/api/v1/catalog/application/services/TitleMatching';

/** Title as the catalogs write it: stores add "- Single" or "- EP" to the folder and tag names */
export function searchTitle(title: string): string {
  return title.replace(/\s*[-–]\s*(single|ep)\s*$/i, '').trim() || title;
}

export function sameTitle(first: string, second: string): boolean {
  return titleKey(searchTitle(first)) === titleKey(searchTitle(second));
}

/** A tag may hold several artists in one text ("A; B", "A feat. B"): any of them counts */
export function artistNames(artists: string[]): string[] {
  const parts = artists.flatMap((artist) => [
    artist,
    ...artist.split(/\s*(?:;|\/| feat\.? | ft\.? )\s*/i),
  ]);
  return [...new Set(parts.map((part) => part.trim()).filter(Boolean))];
}

export function isSameArtist(candidate: string, artists: string[]): boolean {
  const key = artistKey(candidate);
  return !!key && artistNames(artists).some((artist) => artistKey(artist) === key);
}

export interface ReleaseCandidate {
  year: string;
  trackCount: number;
  releaseDate: string;
}

/**
 * Which of the releases with the same title and artist is the one in the library: the one of its
 * year, then the one with the closest number of songs, then the original (oldest) one.
 */
export function compareReleases(year: string, trackCount: number) {
  const yearMiss = (release: ReleaseCandidate) => (year && release.year !== year ? 1 : 0);
  const trackMiss = (release: ReleaseCandidate) => Math.abs(release.trackCount - trackCount);

  return (first: ReleaseCandidate, second: ReleaseCandidate): number =>
    yearMiss(first) - yearMiss(second) ||
    trackMiss(first) - trackMiss(second) ||
    (first.releaseDate || '9999').localeCompare(second.releaseDate || '9999');
}
