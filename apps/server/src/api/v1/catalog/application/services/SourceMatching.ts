/** A YouTube result that could be the audio of a catalog track */
export interface SourceCandidate {
  videoId: string;
  title: string;
  channel: string;
  /** Seconds */
  duration: number;
  views: number;
  verified: boolean;
}

export interface SourceQuery {
  title: string;
  artists: string[];
  /** Seconds */
  duration: number;
}

export interface ScoredCandidate {
  candidate: SourceCandidate;
  score: number;
}

/** Below this, a result is not trusted to be the right song */
export const MIN_SOURCE_SCORE = 35;
/** A result much longer or shorter than the song is a different version (or a video edit) */
const MAX_DURATION_DIFF_S = 20;

/** Versions that are not the original recording, unless the song itself is one */
const UNWANTED_VERSIONS = [
  'live',
  'en vivo',
  'en directo',
  'concierto',
  'concert',
  'cover',
  'karaoke',
  'remix',
  'sped up',
  'speed up',
  'slowed',
  'reverb',
  '8d',
  'nightcore',
  'instrumental',
  'acoustic',
  'acustico',
  'full album',
  'album completo',
  'reaction',
  'tutorial',
  'lesson',
];

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function tokens(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter((token) => token.length > 1);
}

function containsPhrase(text: string, phrase: string): boolean {
  return ` ${text} `.includes(` ${phrase} `);
}

/** Points of a candidate (higher is better), or `null` when it is clearly another song/version */
export function scoreCandidate(query: SourceQuery, candidate: SourceCandidate): number | null {
  const title = normalizeText(candidate.title);
  const channel = normalizeText(candidate.channel.replace(/\s*-\s*topic$/i, ''));
  const isTopic = /-\s*topic$/i.test(candidate.channel);
  const wantedTitle = normalizeText(query.title);
  const artists = query.artists.map(normalizeText).filter(Boolean);

  for (const word of UNWANTED_VERSIONS) {
    if (containsPhrase(title, word) && !containsPhrase(wantedTitle, word)) return null;
  }

  let score = 0;

  if (query.duration > 0 && candidate.duration > 0) {
    const difference = Math.abs(query.duration - candidate.duration);
    if (difference > MAX_DURATION_DIFF_S) return null;
    if (difference <= 2) score += 40;
    else if (difference <= 5) score += 25;
    else if (difference <= 10) score += 10;
  }

  const titleTokens = tokens(query.title);
  if (titleTokens.length > 0) {
    const found = titleTokens.filter((token) => containsPhrase(title, token)).length;
    score += Math.round((found / titleTokens.length) * 30);
  }

  const mainArtist = artists[0];
  if (mainArtist) {
    if (channel === mainArtist) score += 25;
    else if (containsPhrase(title, mainArtist) || channel.includes(mainArtist)) score += 15;
  }

  if (isTopic) score += 15;
  if (candidate.verified) score += 5;
  if (containsPhrase(title, 'official audio') || containsPhrase(title, 'audio oficial'))
    score += 10;
  else if (containsPhrase(title, 'audio')) score += 5;
  if (containsPhrase(title, 'official video') || containsPhrase(title, 'music video')) score -= 5;
  if (candidate.views > 1000) score += Math.min(5, Math.log10(candidate.views) - 3);

  return score;
}

/** Candidates sorted from best to worst, without the rejected ones */
export function rankCandidates(
  query: SourceQuery,
  candidates: SourceCandidate[],
): ScoredCandidate[] {
  return candidates
    .map((candidate) => ({ candidate, score: scoreCandidate(query, candidate) }))
    .filter((entry): entry is ScoredCandidate => entry.score !== null)
    .sort((a, b) => b.score - a.score);
}

export function pickBestSource(
  query: SourceQuery,
  candidates: SourceCandidate[],
): ScoredCandidate | null {
  const [best] = rankCandidates(query, candidates);
  return best && best.score >= MIN_SOURCE_SCORE ? best : null;
}
