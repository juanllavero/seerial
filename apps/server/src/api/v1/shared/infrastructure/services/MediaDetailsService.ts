import path from 'node:path';
import type { ExtrasOwner, LiveVersion, LyricsLine } from '@seerial/domain';
import {
  fileSystemService,
  libraryMatcher,
  songsRepo,
  useCases,
  videosRepo,
} from '@/api/v1/shared/infrastructure/adapters/di/container';
import {
  getAudioInfo,
  summaryHasDolbyAtmos,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/audioInfo';
import { readFfmpegStreamSummary } from '@/api/v1/shared/infrastructure/adapters/ffmpeg/nativeFfmpeg';
import {
  getChapters,
  getOnlyRuntime,
} from '@/api/v1/shared/infrastructure/adapters/ffmpeg/mediaInfo';
import { messages } from '@/config/messages';
import { extraTypes, videoExtensions } from '@/utils/constants';
import { type ExtraFileName, parseExtraFileName } from './extraFileName';
import { type LiveSource, matchLiveVersions } from './liveVersionMatch';
import { applyLiveVersionOrders } from './liveVersionOrder';
import { pickExtraAlbum } from './extraAlbums';
import { musicVideoGainDb } from './musicVideoGain';
import { matchMusicVideos } from './musicVideoMatch';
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

export function buildLyricLookupCandidates(songBaseName: string, songTitle: string, trackNumber: number) {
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

export function resolveLyricCandidateMatch(fileName: string, lyricCandidates: string[]) {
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

export type FoundExtra = ExtraFileName & { src: string; type: string };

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

/** The extras of some folders. Newest first; the ones without a date keep their order, after them */
async function findExtrasInFolders(folders: string[]): Promise<FoundExtra[]> {
  const results = await Promise.all(folders.map((folder) => findExtrasInFolder(folder)));
  return results.flat().sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
}

/** The extras of an album are next to its folder, with the ones of the rest of the artist */
const albumExtrasFolders = (album: { folder?: string }) =>
  album.folder ? [path.dirname(album.folder)] : [];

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

  return findExtrasInFolders([...new Set(collection.albums.flatMap(albumExtrasFolders))]);
}

/** The extra is in the extras folder of the album (next to it, with the rest of the artist's) */
function isExtraOfAlbum(extra: { src: string }, album: { folder?: string }) {
  const [folder] = albumExtrasFolders(album);
  if (!folder) return false;
  const relative = path.relative(folder, extra.src);
  return !relative.startsWith('..') && !path.isAbsolute(relative);
}

/** The songs this extra is the video of (a video can be the one of several, rarely) */
function songsOfExtra<T extends { id?: string; title: string }>(songs: T[], extra: FoundExtra) {
  const ids = new Set(matchMusicVideos(songs, [extra]).map(({ songId }) => songId));
  return songs.filter((song) => song.id && ids.has(song.id));
}

/**
 * The extras of a collection, each music video with the album of the song it is the video of: the
 * lists of the videos of a collection are split by album.
 */
export async function findMusicExtrasWithAlbums(collectionId: string) {
  const [extras, collection] = await Promise.all([
    findMusicExtras(collectionId),
    useCases.getCollectionById().execute(collectionId),
  ]);
  const albums = (
    await Promise.all(collection?.albums.map(({ id }) => useCases.getAlbumById().execute(id)) ?? [])
  ).filter((album) => !!album);

  return extras.map((extra) => {
    const candidates = albums.filter(
      (album) => isExtraOfAlbum(extra, album) && songsOfExtra(album.songs ?? [], extra).length > 0,
    );
    return { ...extra, ...pickExtraAlbum(candidates) };
  });
}

/**
 * The extras of a playlist, each music video with the album of the song it is the video of. A song
 * that is only in a playlist folder has the album of the same song of the library, if there is one.
 */
export async function findPlayListExtrasWithAlbums(playlistId: string) {
  const songs = (await getPlayListOrFail(playlistId)).songs ?? [];
  const extras = await findPlayListExtras(playlistId);
  const albumsById = new Map<string, ReturnType<typeof getAlbumOrNull>>();
  const getAlbum = (albumId: string) => {
    let album = albumsById.get(albumId);
    if (!album) {
      album = getAlbumOrNull(albumId);
      albumsById.set(albumId, album);
    }
    return album;
  };

  return Promise.all(
    extras.map(async (extra) => {
      const albumIds = new Set<string>();
      for (const song of songsOfExtra(songs, extra)) {
        const sources = song.albumId
          ? [{ albumId: song.albumId }]
          : await libraryMatcher.findAlbumSongs(song);
        for (const { albumId } of sources) albumIds.add(albumId);
      }
      const candidates = (await Promise.all([...albumIds].map(getAlbum))).filter(
        (album) => !!album,
      );
      return { ...extra, ...pickExtraAlbum(candidates) };
    }),
  );
}

async function getAlbumOrNull(albumId: string) {
  return useCases.getAlbumById().execute(albumId);
}

async function getAlbumOrFail(albumId: string) {
  const album = await useCases.getAlbumById().execute(albumId);
  if (!album) throw new NotFoundException(messages.errors.notFound.album);
  return album;
}

async function getPlayListOrFail(playlistId: string) {
  const playList = await useCases.getPlayListById().execute(playlistId);
  if (!playList) throw new NotFoundException(messages.errors.notFound.playlist);
  return playList;
}

async function findSongsOf({ collectionId, albumId, playlistId }: ExtrasOwner) {
  if (albumId) return (await getAlbumOrFail(albumId)).songs ?? [];
  if (playlistId) return (await getPlayListOrFail(playlistId)).songs ?? [];
  if (!collectionId) return [];

  const collection = await useCases.getCollectionById().execute(collectionId);
  const albums = await Promise.all(collection?.albums.map(({ id }) => getAlbumOrNull(id)) ?? []);
  return albums.flatMap((album) => album?.songs ?? []);
}

/** Gain (dB) an extra plays with: a music or lyrics video takes the one of its song */
export async function findMusicVideoGainDb(owner: ExtrasOwner, filePath: string) {
  const extra = (await findExtrasOf(owner)).find(({ src }) => src === filePath);
  return extra ? musicVideoGainDb(extra, await findSongsOf(owner)) : null;
}

/** The extras of a playlist: the ones of its own folder, if it comes from one */
export async function findPlayListExtras(playlistId: string) {
  const { folder } = await getPlayListOrFail(playlistId);
  return findExtrasInFolders(folder ? [folder] : []);
}

export async function findAlbumMusicVideos(albumId: string) {
  const album = await getAlbumOrFail(albumId);
  const extras = await findExtrasInFolders(albumExtrasFolders(album));
  return matchMusicVideos(album.songs ?? [], extras);
}

/**
 * The videos of the songs of a playlist: from the extras of the playlist, or else the ones the song
 * has in its album. A song of a playlist folder has no album: the same song of the library is used.
 */
export async function findPlayListMusicVideos(playlistId: string) {
  const songs = (await getPlayListOrFail(playlistId)).songs ?? [];
  const own = matchMusicVideos(songs, await findPlayListExtras(playlistId));
  const found = new Set(own.map((video) => video.songId));

  // Albums are read once, and so are the folders: the albums of an artist share it
  const videosByAlbum = new Map<string, Promise<ReturnType<typeof matchMusicVideos<FoundExtra>>>>();
  const extrasByFolder = new Map<string, Promise<FoundExtra[]>>();
  const videosOfAlbum = (albumId: string) => {
    let videos = videosByAlbum.get(albumId);
    if (!videos) {
      videos = useCases
        .getAlbumById()
        .execute(albumId)
        .then(async (album) => {
          const [folder] = album ? albumExtrasFolders(album) : [];
          if (!album || !folder) return [];
          const extras = extrasByFolder.get(folder) ?? findExtrasInFolders([folder]);
          extrasByFolder.set(folder, extras);
          return matchMusicVideos(album.songs ?? [], await extras);
        });
      videosByAlbum.set(albumId, videos);
    }
    return videos;
  };

  const fromAlbums = await Promise.all(
    songs.map(async (song) => {
      if (!song.id || found.has(song.id)) return [];

      const sources = song.albumId
        ? [{ songId: song.id, albumId: song.albumId }]
        : await libraryMatcher.findAlbumSongs(song);
      for (const source of sources) {
        const video = (await videosOfAlbum(source.albumId)).find(
          ({ songId }) => songId === source.songId,
        );
        if (video) return [{ ...video, songId: song.id }];
      }
      return [];
    }),
  );

  return [...own, ...fromAlbums.flat()];
}

/** Types of extra that are a performance of a song, or a whole concert */
const LIVE_EXTRA_TYPES = ['live', 'concert'];

interface VideoFacts {
  chapters: { title: string; time: number }[];
  /** Seconds */
  duration: number;
  hasDolbyAtmos: boolean;
}

async function readHasDolbyAtmos(src: string): Promise<boolean> {
  try {
    return summaryHasDolbyAtmos(await readFfmpegStreamSummary(src));
  } catch (err) {
    mediaDetailsLogger.warn({ err, src }, 'Failed to check Dolby Atmos of a live video');
    return false;
  }
}

/** Chapters and length of the videos already read: they only change when the file does */
const videoFacts = new Map<string, Promise<VideoFacts>>();

async function readVideoFacts(
  src: string,
  known?: { chapters?: { title: string; time: number }[]; runtime?: number },
): Promise<VideoFacts> {
  const stats = await fileSystemService.getFileStats(src);
  const key = `${src}|${stats?.mtimeMs ?? ''}`;

  let facts = videoFacts.get(key);
  if (!facts) {
    facts = (async () => {
      const hasDolbyAtmos = await readHasDolbyAtmos(src);
      const chapters = known?.chapters?.length ? known.chapters : await getChapters(src);
      // The length only matters to end the last chapter
      if (chapters.length === 0) return { chapters: [], duration: 0, hasDolbyAtmos };
      const minutes = known?.runtime || (await getOnlyRuntime(src));
      return { chapters, duration: minutes * 60, hasDolbyAtmos };
    })();
    videoFacts.set(key, facts);
    facts.catch(() => videoFacts.delete(key));
  }
  return facts;
}

const extraToSource = async (extra: FoundExtra): Promise<LiveSource> => ({
  src: extra.src,
  title: extra.title,
  extraType: extra.type,
  extraSubtitle: extra.subtitle,
  year: extra.year,
  wholeFileMatches: true,
  ...(await readVideoFacts(extra.src)),
});

/** Concerts and live videos among the extras, and the movies of the collection of the album */
async function findLiveSources(album: {
  folder?: string;
  collectionId?: string | null;
}): Promise<LiveSource[]> {
  const extras = (await findExtrasInFolders(albumExtrasFolders(album))).filter((extra) =>
    LIVE_EXTRA_TYPES.includes(extra.type),
  );
  const fromExtras = await Promise.all(extras.map(extraToSource));

  const movies = album.collectionId
    ? ((await useCases.getCollectionById().execute(album.collectionId))?.movies ?? [])
    : [];
  const fromMovies = (
    await Promise.all(
      movies.map(async (movie) => {
        const videos = await videosRepo.findByMovieId(movie.id);
        return Promise.all(
          videos.map(
            async (video): Promise<LiveSource> => ({
              src: video.fileSrc,
              videoId: video.id,
              title: videos.length > 1 ? `${movie.name} - ${video.title}` : movie.name,
              year: Number(movie.year) || undefined,
              wholeFileMatches: false,
              ...(await readVideoFacts(video.fileSrc, {
                chapters: video.chapters,
                runtime: video.runtime,
              })),
            }),
          ),
        );
      }),
    )
  ).flat();

  return [...fromExtras, ...fromMovies];
}

/** Songs checked against the title of their file */
const checkedTitles = new Set<string>();

/**
 * The chapters of a concert name the songs as the world knows them, but the library may have
 * replaced the title of a song by the international one: the title of its file is also a name.
 * Songs from before that was saved are read once and saved.
 */
async function withOriginalTitles<
  T extends { id?: string; title: string; originalTitle?: string | null; fileSrc: string },
>(songs: T[]): Promise<T[]> {
  return Promise.all(
    songs.map(async (song) => {
      if (!song.id || song.originalTitle || checkedTitles.has(song.id)) return song;
      checkedTitles.add(song.id);

      const tagTitle = (await getAudioInfo(song.fileSrc))?.title;
      if (!tagTitle || tagTitle === song.title) return song;
      await songsRepo.update(song.id, { originalTitle: tagTitle });
      return { ...song, originalTitle: tagTitle };
    }),
  );
}

const round = (seconds: number) => Math.round(seconds * 1000) / 1000;

function toLiveVersions(
  matches: ReturnType<typeof matchLiveVersions>,
  songIdOf: (songId: string) => string = (songId) => songId,
): LiveVersion[] {
  return matches
    .map(({ songId, source, chapter }) => ({
      songId: songIdOf(songId),
      title: source.title,
      subtitle: chapter?.title,
      year: source.year,
      src: source.src,
      extraType: source.extraType,
      extraSubtitle: source.extraSubtitle,
      videoId: source.videoId,
      hasDolbyAtmos: source.hasDolbyAtmos,
      start: chapter && round(chapter.start),
      end: chapter && round(chapter.end),
    }))
    .sort(
      (a, b) =>
        (b.year ?? 0) - (a.year ?? 0) ||
        a.title.localeCompare(b.title) ||
        (a.start ?? 0) - (b.start ?? 0),
    );
}

async function inSavedOrder(versions: LiveVersion[]): Promise<LiveVersion[]> {
  if (versions.length === 0) return versions;
  const songIds = [...new Set(versions.map((version) => version.songId))];
  return applyLiveVersionOrders(versions, await songsRepo.findLiveVersionOrders(songIds));
}

/** The live performances of the songs of an album: its extras and the movies of its collection */
export async function findAlbumLiveVersions(albumId: string): Promise<LiveVersion[]> {
  const album = await getAlbumOrFail(albumId);
  const sources = await findLiveSources(album);
  if (sources.length === 0) return [];

  const songs = album.songs ?? [];
  const named = sources.some((source) => source.chapters.length > 0)
    ? await withOriginalTitles(songs)
    : songs;
  return inSavedOrder(toLiveVersions(matchLiveVersions(named, sources)));
}

/**
 * The live performances of the songs of a playlist: from the extras of its folder, and the ones the
 * song has through its album (as with the music videos)
 */
export async function findPlayListLiveVersions(playlistId: string): Promise<LiveVersion[]> {
  const songs = (await getPlayListOrFail(playlistId)).songs ?? [];
  const ownExtras = (await findPlayListExtras(playlistId)).filter((extra) =>
    LIVE_EXTRA_TYPES.includes(extra.type),
  );
  const own = toLiveVersions(
    matchLiveVersions(songs, await Promise.all(ownExtras.map(extraToSource))),
  );

  const byAlbum = new Map<string, Promise<LiveVersion[]>>();
  const versionsOfAlbum = (albumId: string) => {
    let versions = byAlbum.get(albumId);
    if (!versions) {
      versions = findAlbumLiveVersions(albumId).catch(() => []);
      byAlbum.set(albumId, versions);
    }
    return versions;
  };

  const fromAlbums = await Promise.all(
    songs.map(async (song) => {
      if (!song.id) return [];
      const sources = song.albumId
        ? [{ songId: song.id, albumId: song.albumId }]
        : await libraryMatcher.findAlbumSongs(song);
      const found = await Promise.all(
        sources.map(async (source) =>
          (await versionsOfAlbum(source.albumId))
            .filter(({ songId }) => songId === source.songId)
            .map((version) => ({ ...version, songId: song.id as string })),
        ),
      );
      return found.flat();
    }),
  );

  const all = [...own, ...fromAlbums.flat()];
  const seen = new Set<string>();
  return inSavedOrder(
    all.filter((version) => {
      const key = `${version.songId}|${version.src}|${version.start ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  );
}

/** The videos that hold live performances, as the extras they play as */
const liveFilesAsExtras = (versions: LiveVersion[], known: FoundExtra[]): FoundExtra[] => {
  const files = new Map<string, FoundExtra>();
  for (const { src, title, year } of versions) {
    if (!files.has(src) && !known.some((extra) => extra.src === src)) {
      files.set(src, { title, year, src, type: 'concert' });
    }
  }
  return [...files.values()];
};

/** Every extra file that can be played as part of a collection, an album or a playlist */
export async function findExtrasOf({
  collectionId,
  albumId,
  playlistId,
}: ExtrasOwner): Promise<FoundExtra[]> {
  if (collectionId) return findMusicExtras(collectionId);
  if (albumId) {
    const extras = await findExtrasInFolders(albumExtrasFolders(await getAlbumOrFail(albumId)));
    // The movies with live performances play as extras of the album
    return [...extras, ...liveFilesAsExtras(await findAlbumLiveVersions(albumId), extras)];
  }
  if (playlistId) {
    const [own, videos, live] = await Promise.all([
      findPlayListExtras(playlistId),
      findPlayListMusicVideos(playlistId),
      findPlayListLiveVersions(playlistId),
    ]);
    return [...own, ...videos, ...liveFilesAsExtras(live, [...own, ...videos])];
  }
  return [];
}
