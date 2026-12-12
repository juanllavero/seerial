import path from 'node:path';
import type { LyricsLine } from '@seerial/domain';
import { fileSystemService, useCases } from '@/api/v1/shared/infrastructure/adapters/di/container';
import { messages } from '@/config/messages';
import { extraTypes, videoExtensions } from '@/utils/constants';
import { type ExtraFileName, parseExtraFileName } from './extraFileName';
import logger from '@/utils/logger';
import { buildLyricsFromLrc, buildLyricsFromTtml } from '@/utils/lyricsParser';
import { findContent } from './artwork/contentArtwork';
import { findThemeMedia } from './artwork/themeMedia';
import { BadRequestException, NotFoundException } from '../web/exceptions/HTTPExceptions';

const mediaDetailsLogger = logger.child({ category: 'Media Details' });

/** Normalizes typographic quotes/apostrophes to ASCII equivalents for cross-source filename matching. */
function normalizeForComparison(value: string) {
  return value
    .replace(/[\u2018\u2019\u201A\u201B\u02BC\uFF07]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u02BA\uFF02]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .trim()
    .replace(/\s+/g, ' ');
}

function stripTrackPrefix(value: string) {
  return value.replace(/^\d+[\s._-]+/, '').trim();
}

function buildLyricLookupCandidates(songBaseName: string, songTitle: string, trackNumber: number) {
  const candidates = new Set<string>();

  const addCandidate = (value: string) => {
    const normalized = normalizeForComparison(value);
    if (normalized) {
      candidates.add(normalized);
    }
  };

  addCandidate(songBaseName);
  const strippedOnce = stripTrackPrefix(songBaseName);
  addCandidate(strippedOnce);
  addCandidate(stripTrackPrefix(strippedOnce));
  addCandidate(songTitle);

  if (trackNumber > 0 && songTitle) {
    const compactTrack = String(trackNumber);
    const paddedTrack = compactTrack.padStart(2, '0');

    for (const trackValue of [compactTrack, paddedTrack]) {
      addCandidate(`${trackValue} ${songTitle}`);
      addCandidate(`${trackValue}. ${songTitle}`);
      addCandidate(`${trackValue} - ${songTitle}`);
    }
  }

  return Array.from(candidates);
}

function resolveLyricCandidateMatch(fileName: string, lyricCandidates: string[]) {
  const lyricBaseName = normalizeForComparison(path.basename(fileName, path.extname(fileName)));
  const lowerLyricBaseName = lyricBaseName.toLowerCase();

  for (const candidate of lyricCandidates) {
    const lowerCandidate = candidate.toLowerCase();

    if (lowerLyricBaseName === lowerCandidate) {
      return { language: 'original', matchedCandidate: candidate };
    }

    if (lowerLyricBaseName.startsWith(`${lowerCandidate}.`)) {
      return {
        language: lyricBaseName.slice(candidate.length + 1),
        matchedCandidate: candidate,
      };
    }
  }

  return null;
}

/**
 * Fetches details for a single media item by type and ID.
 */
export async function getDetails(type: string, id: string) {
  let result: unknown;
  switch (type) {
    case 'collection':
      result = await useCases.getCollectionById().execute(id);
      // Sorting logic from the original endpoint can be applied here
      break;
    case 'series':
      result = await useCases.getSeriesById().execute(id);
      break;
    case 'season':
      result = await useCases.getSeasonById().execute(id);
      break;
    case 'episode':
      result = await useCases.getEpisodeById().execute(id);
      break;
    case 'video':
      result = await useCases.getVideoById().execute(id);
      break;
    case 'movie':
      result = await useCases.getMoviebyId().execute(id);
      break;
    case 'album':
      result = await useCases.getAlbumById().execute(id);
      break;
    case 'seriesBySeasonId':
      result = await useCases.getSeasonById().execute(id);
      break;
    case 'episode-video':
      result = await useCases.getVideoByEpisodeId().execute(id);
      break;
    case 'movie-video':
      result = await useCases.getVideoByMovieId().execute(id);
      break;
    default:
      throw new BadRequestException(messages.errors.validation.invalidData);
  }
  if (!result) throw new NotFoundException();
  return result;
}

/**
 * Background video or theme song of a movie, series or season: the name of its file, or null when it
 * has none. A season without its own plays the one of the series (`inherited`).
 */
export async function findMediaBackground(
  mediaType: 'video' | 'music',
  itemType: 'movie' | 'series' | 'season',
  id: string,
): Promise<{ fileName: string; inherited: boolean } | null> {
  const file = await findThemeMedia(
    itemType,
    await findContent(itemType, id),
    mediaType === 'music' ? 'theme' : 'video',
  );
  if (!file) return null;

  const fileName = path.basename(file);
  return { fileName, inherited: itemType === 'season' && !/^season\d+-/i.test(fileName) };
}

/**
 * Finds, parses, and merges lyric files (.lrc, .ttml) for a given song.
 *
 * Priority:
 * 1. TTML original → parse words + pronunciation from TTML, attach .lrc translations.
 * 2. LRC original  → parse (E)LRC, attach .pronunciation.lrc and first .lrc translation.
 *    Also used when the TTML has no readable lyric lines.
 *
 * @param songId - The ID of the song.
 * @returns A promise resolving to a flat array of `LyricsLine` objects.
 */
export async function findLyricsForSong(songId: string): Promise<LyricsLine[]> {
  const song = await useCases.getSongById().execute(songId);
  if (!song) {
    throw new NotFoundException(messages.errors.notFound.song);
  }

  try {
    const songDirectory = path.dirname(song.fileSrc);
    const songBaseName = path.basename(song.fileSrc, path.extname(song.fileSrc));
    const filesInDir = (await fileSystemService.getFilesInFolder(songDirectory)).map(
      (entry) => entry.name,
    );
    const lyricCandidates = buildLyricLookupCandidates(songBaseName, song.title, song.trackNumber);

    const isLrc = (f: string) => path.extname(f).toLowerCase() === '.lrc';
    const isTtml = (f: string) => path.extname(f).toLowerCase() === '.ttml';
    const matchLang = (f: string) => resolveLyricCandidateMatch(f, lyricCandidates)?.language;
    const isTranslation = (lang: string | undefined) =>
      lang !== undefined && lang !== 'original' && lang !== 'pronunciation';

    const ttmlOriginal = filesInDir.filter(isTtml).find((f) => matchLang(f) === 'original');
    const lrcFiles = filesInDir.filter(isLrc);
    const firstTranslation = lrcFiles.find((f) => isTranslation(matchLang(f)));

    let lines: LyricsLine[] = [];

    if (ttmlOriginal) {
      const [ttmlContent, translationContent] = await Promise.all([
        fileSystemService.readFile(path.join(songDirectory, ttmlOriginal)),
        firstTranslation
          ? fileSystemService.readFile(path.join(songDirectory, firstTranslation))
          : Promise.resolve(undefined),
      ]);
      lines = buildLyricsFromTtml(ttmlContent, translationContent);
      if (lines.length === 0) {
        mediaDetailsLogger.warn(
          { songId, ttmlOriginal },
          'The TTML has no readable lyric lines; trying the LRC next to it',
        );
      }
    }

    if (lines.length === 0) {
      const lrcOriginal = lrcFiles.find((f) => matchLang(f) === 'original');
      if (!lrcOriginal) {
        if (!ttmlOriginal) {
          mediaDetailsLogger.warn(
            { songId, songFileSrc: song.fileSrc, lyricCandidates },
            'No lyric files matched the song basename',
          );
        }
        return [];
      }

      const pronunciationFile = lrcFiles.find((f) => matchLang(f) === 'pronunciation');
      const [originalContent, pronunciationContent, translationContent] = await Promise.all([
        fileSystemService.readFile(path.join(songDirectory, lrcOriginal)),
        pronunciationFile
          ? fileSystemService.readFile(path.join(songDirectory, pronunciationFile))
          : Promise.resolve(undefined),
        firstTranslation
          ? fileSystemService.readFile(path.join(songDirectory, firstTranslation))
          : Promise.resolve(undefined),
      ]);
      lines = buildLyricsFromLrc(originalContent, pronunciationContent, translationContent);
    }

    if (lines.length === 0) {
      mediaDetailsLogger.warn(
        { songId, songFileSrc: song.fileSrc, lyricCandidates },
        'No lyric lines could be parsed from the matched files',
      );
      return [];
    }

    mediaDetailsLogger.info(
      {
        songId,
        song: path.basename(song.fileSrc),
        lyricsFile: ttmlOriginal ?? lrcFiles.find((f) => matchLang(f) === 'original'),
        translationFile: firstTranslation,
        lineCount: lines.length,
        pronunciationLines: lines.filter(
          (line) => line.words?.pronunciation?.length || line.plainText?.pronunciation,
        ).length,
        translatedLines: lines.filter((line) => line.translation).length,
      },
      'Resolved and parsed lyrics for song',
    );

    return lines;
  } catch (error) {
    mediaDetailsLogger.error(error, 'Error processing lyrics');
    throw new Error('An internal error occurred while processing lyrics.');
  }
}

type FoundExtra = ExtraFileName & { src: string; type: string };

/**
 * Finds extra files in a folder and extracts metadata based on filename patterns.
 */
async function findExtrasInFolder(folder: string): Promise<FoundExtra[]> {
  const foundExtras: FoundExtra[] = [];

  // Check for the existence of 'extras' or 'Extras'
  const extrasPathCandidates = [path.join(folder, 'extras'), path.join(folder, 'Extras')];
  let extrasPath: string | undefined;

  for (const candidate of extrasPathCandidates) {
    if (await fileSystemService.isFolder(candidate)) {
      extrasPath = candidate;
      break;
    }
  }

  if (!extrasPath) {
    return [];
  }

  const files = (await fileSystemService.getFilesInFolder(extrasPath)).map((entry) => entry.name);

  for (const file of files) {
    const fileExt = path.extname(file).toLowerCase();

    if (!videoExtensions.includes(fileExt)) {
      continue;
    }

    const baseName = path.basename(file, fileExt);

    for (const type of extraTypes) {
      const suffix = `-${type}`;
      if (baseName.endsWith(suffix)) {
        const nameWithoutSuffix = baseName.substring(0, baseName.length - suffix.length);
        foundExtras.push({
          ...parseExtraFileName(nameWithoutSuffix),
          src: path.join(extrasPath, file),
          type,
        });

        break;
      }
    }
  }

  return foundExtras;
}

/**
 * Finds extra video files (concerts, interviews, etc.) in the folders
 * of albums belonging to a specific collection.
 * @param collectionId - The ID of the music collection.
 * @returns A promise that resolves to a flat array of all found extra media.
 */
export async function findMusicExtras(collectionId: string) {
  const collection = await useCases.getCollectionById().execute(collectionId);
  if (!collection) {
    throw new NotFoundException(messages.errors.notFound.collection);
  }

  const rootFolders = new Set<string>();
  for (const album of collection.albums) {
    if (album.folder) {
      rootFolders.add(path.dirname(album.folder));
    }
  }

  const promises = Array.from(rootFolders).map((folder) => findExtrasInFolder(folder));

  const results = await Promise.all(promises);
  // Newest first; the ones without a date keep their order, after them
  return results.flat().sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
}
