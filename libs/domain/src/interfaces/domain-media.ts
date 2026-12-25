import type { AudioQuality } from './domain-music';
import type { CastData, LibraryType } from './media-core';
import type { AudioTrack, Chapter, MediaInfo, SubtitleTrack, VideoTrack } from './media-info';

export interface Artist {
  id: string;
  name: string;
  /** Biography and picture found online */
  description?: string;
  imageSrc?: string;
  /** When its information was searched online: it is not searched again */
  metadataFetchedAt?: string | null;
}

/** Tags of the files of a song or an album, as they were last read */
export interface SongFileTags {
  title: string;
  artists: string[];
  composers: string[];
  trackNumber: number;
  discNumber: number;
  /** Taken from a file that had not changed: what is stored may not come from these tags */
  baseline?: boolean;
}

export interface AlbumFileTags {
  title: string;
  year: string;
  genres: string[];
  artists: string[];
  baseline?: boolean;
}

export interface Album {
  id: string;
  libraryId: string;
  /** Collection the item belongs to, if any */
  collectionId?: string | null;
  title: string;
  year?: string;
  genres: string[];
  folder: string;
  description?: string;
  coverSrc: string;
  /** When its information was searched online: it is not searched again */
  metadataFetchedAt?: string | null;
  /** When its names in Japanese, Korean or Chinese were looked up in latin letters (once) */
  internationalNamesAt?: string | null;
  fileTags?: AlbumFileTags | null;
  embeddedCoverHash?: string | null;

  songs: Song[];
  albumArtists: AlbumArtist[];
}

export interface AlbumArtist {
  id: string;
  album: Album;
  artist: Artist;
}

export interface Collection {
  id: string;
  title: string;
  description?: string;
  backgroundSrc: string;
  backgroundsUrls: string[];
  coverSrc: string;
  coversUrls: string[];
  numberOfItems?: number;
  musicPosterSrc?: string;
  /** Its movies show their title next to the logo, unless they choose otherwise */
  showTitlesWithLogo?: boolean;
  shows: Series[];
  movies: Movie[];
  albums: Album[];
  songs?: Song[];
}

export interface ContinueWatching {
  id: string;
  userId: string;
  seriesId?: string;
  series?: Series;
  movieId?: string;
  movie?: Movie;
  videoId: string;
  video: Video;
}

export interface Episode {
  id: string;
  seasonId: string;
  name: string;
  nameLock: boolean;
  year: string;
  yearLock: boolean;
  overview: string;
  overviewLock: boolean;
  score: number;
  directedBy: string[];
  directedByLock: boolean;
  writtenBy: string[];
  writtenByLock: boolean;
  episodeNumber: number;
  seasonNumber: number;
  order: number;
  /** TMDb episode the metadata come from, when its numbers are not the ones of this episode */
  metadataSeason?: number | null;
  metadataEpisode?: number | null;
  video: Video;
}

export interface Library {
  id: string;
  name: string;
  language: string;
  type: LibraryType;
  order: number;
  hidden: boolean;
  folders: string[];
  preferAudioLan?: string;
  preferSubLan?: string;
  subsMode?: string;
  analyzedFiles: Record<string, string>;
  analyzedFolders: Record<string, string>;
  backgroundSrc: string;
  series: Series[];
  movies: Movie[];
  albums: Album[];
  collections: Collection[];
}

/**
 * Library as returned by the list/detail endpoints: the (potentially huge) scan bookkeeping
 * (`analyzedFiles`, `analyzedFolders`) is not sent to clients.
 */
export type LibrarySummary = Omit<Library, 'analyzedFiles' | 'analyzedFolders'>;

export interface Movie {
  id: string;
  libraryId: string;
  /** Collection the item belongs to, if any */
  collectionId?: string | null;
  imdbId: string;
  themdbId: number;
  imdbScore: number;
  score: number;
  order: number;
  name: string;
  nameLock: boolean;
  overview: string;
  overviewLock: boolean;
  year: string;
  yearLock: boolean;
  tagline: string;
  taglineLock: boolean;
  genres: string[];
  genresLock: boolean;
  productionStudios: string[];
  productionStudiosLock: boolean;
  directedBy: string[];
  directedByLock: boolean;
  writtenBy: string[];
  writtenByLock: boolean;
  creator: string[];
  creatorLock: boolean;
  musicComposer: string[];
  musicComposerLock: boolean;
  cast: CastData[];
  videoSrc: string;
  musicSrc: string;
  folder: string;
  logoSrc: string;
  /** The title is shown instead of a logo, chosen by the user */
  logoHidden?: boolean;
  /** The title is shown next to the logo (empty: the collection decides) */
  showTitleWithLogo?: boolean | null;
  /** What is shown in the end, with the choice of the collection */
  titleWithLogo?: boolean;
  logosUrls: string[];
  backgroundSrc: string;
  backgroundsUrls: string[];
  coverSrc: string;
  coversUrls: string[];
  watchLists: WatchList[];
  videos: Video[];
  extras: Video[];
}

export interface PlayList {
  id: string;
  /** Empty for playlists created from a library folder (shared by all users). */
  userId?: string | null;
  /** Set only for playlists created from a folder inside the library "Playlists" folder. */
  libraryId?: string | null;
  /** Source folder of a folder-based playlist. */
  folder?: string | null;
  title: string;
  description?: string;
  coverSrc?: string;
  /** False: songs are listed alphabetically. True: the admin reordered them manually. */
  customOrder?: boolean;
  /** Position among the playlists; ties (never reordered) are sorted by title. */
  order?: number;
  /** Up to 4 album covers of its songs (for the playlist card). Only present with the songs. */
  images?: string[];
  /** Songs of the playlist (local and referenced). Only present when the playlist is fetched with its songs. */
  songs?: Song[];
}

export interface Season {
  id: string;
  seriesId: string;
  order: number;
  name: string;
  nameLock: boolean;
  year: string;
  yearLock: boolean;
  overview: string;
  overviewLock: boolean;
  seasonNumber: number;
  backgroundSrc: string;
  backgroundsUrls: string[];
  videoSrc: string;
  musicSrc: string;
  watchLists: WatchList[];
  episodes: Episode[];
}

export interface Series {
  id: string;
  libraryId: string;
  /** Collection the item belongs to, if any */
  collectionId?: string | null;
  themdbId: number;
  order: number;
  name: string;
  nameLock: boolean;
  overview: string;
  overviewLock: boolean;
  year: string;
  yearLock: boolean;
  score: number;
  tagline: string;
  taglineLock: boolean;
  logoSrc: string;
  /** The title is shown instead of a logo, chosen by the user */
  logoHidden?: boolean;
  logosUrls: string[];
  coverSrc: string;
  coversUrls: string[];
  productionStudios: string[];
  productionStudiosLock: boolean;
  creator: string[];
  creatorLock: boolean;
  musicComposer: string[];
  musicComposerLock: boolean;
  genres: string[];
  genresLock: boolean;
  cast: CastData[];
  preferAudioLan?: string;
  preferSubLan?: string;
  subsMode?: string;
  folder: string;
  episodeGroupId: string | null;
  analyzingFiles: boolean;
  watchLists: WatchList[];
  seasons: Season[];
}

export interface Song {
  id?: string;
  /** Empty for songs that only belong to a folder-based playlist. */
  albumId?: string | null;
  title: string;
  /** The title of the file, when the one shown was replaced by its international name */
  originalTitle?: string | null;
  fileSize?: number | null;
  fileTags?: SongFileTags | null;
  codec: string;
  /** True when the song is Dolby Atmos, either the original file or its `.atmos` companion file. */
  hasDolbyAtmos: boolean;
  /** Quality of the original file. Null until the file is analyzed. */
  audioQuality?: AudioQuality | null;
  trackNumber: number;
  discNumber: number;
  artists: string[];
  composers: string[];
  duration: number;
  fileSrc: string;
  /**
   * Picture embedded in the file of a song without album: null until it is looked for, empty when
   * the file has none. Inside a playlist, songs of an album carry the album cover here.
   */
  coverSrc?: string | null;
  /**
   * Year from the file's date tag ('' when it has none, null when it was not read yet). Inside a
   * playlist, songs of an album carry the album's year here.
   */
  year?: string | null;
  /**
   * Dolby Atmos version of a song whose original file is not Atmos (`name.atmos.ext`).
   * Null when the original is already Atmos or there is no valid Atmos companion file.
   */
  atmosFileSrc?: string | null;
  /**
   * Gain in dB (zero or negative) that brings the original file down to the loudness of its Dolby
   * Atmos version. Atmos is passed through untouched, so only the original can be adjusted.
   * Null when there is no Atmos version or it could not be measured.
   */
  atmosMatchGainDb?: number | null;
  /** Integrated loudness (LUFS) of a song with no Atmos version, measured for volume normalization. */
  loudnessLufs?: number | null;
  /**
   * Gain in dB (zero or negative) that brings a song with no Atmos version to the loudness the
   * server is set to normalize to. Null when normalization is off or the song cannot be adjusted.
   */
  volumeGainDb?: number | null;
  /** Modification time (ms) of the original file when it was last analyzed. */
  fileModifiedAt?: number | null;
}

export interface LyricsLine {
  agent: 'v1' | 'v2';
  startTime: number;
  plainText?: PlainLyricsLine;
  words?: EnhancedLyricsLine;
  translation?: string;
  isBlank?: boolean;
}

export interface PlainLyricsLine {
  original?: string;
  pronunciation?: string;
}

export interface EnhancedLyricsLine {
  original: LyricWord[];
  pronunciation?: LyricWord[];
  backgroundVocals?: LyricWord[];
}

export interface LyricWord {
  text: string;
  startTime: number;
  endTime: number;
}

export type LyricFileFormat = 'ttml' | 'lrc';
export type LyricFileRole = 'original' | 'translation' | 'pronunciation';

/** Which lyric file of a song: the server derives the file name from it. */
export interface LyricFileRef {
  format: LyricFileFormat;
  role: LyricFileRole;
  /** Only for translations */
  language?: string;
}

export interface LyricFile extends LyricFileRef {
  fileName: string;
  size: number;
  modifiedAt: number;
}

/** How a lyrics file is synced: not at all (only text), by line, or by word or syllable */
export type LyricsTiming = 'None' | 'Line' | 'Word';

/** How the lyrics of a song are synced */
export interface SongLyricsTiming {
  songId: string;
  timing: LyricsTiming;
}

export interface SaveLyricFileDTO extends LyricFileRef {
  content: string;
}

/** An SRT next to a video: `<video>.<suffix>.srt` */
export interface SubtitleFile {
  /** What goes between the name of the video and ".srt": the language (`es`), maybe more (`es.forced`) */
  suffix: string;
  fileName: string;
  size: number;
  modifiedAt: number;
}

export interface LRCFile {
  language: string;
  content: string;
}

export interface LRCLine {
  time: number;
  text: string;
}

export interface Video {
  id: string;
  title: string;
  fileSrc: string;
  hash: string;
  runtime: number;
  fileSize?: number | null;
  fileModifiedAt?: number | null;
  imgSrc: string;
  imgUrls: string[];
  continueWatching: ContinueWatching[];
  watchLists: WatchList[];
  mediaInfo?: MediaInfo;
  videoTracks?: VideoTrack[];
  subtitleTracks?: SubtitleTrack[];
  audioTracks?: AudioTrack[];
  chapters?: Chapter[];
  selectedAudioTrack?: number;
  selectedSubtitleTrack?: number;
  extraType?: string;
  episodeId?: string;
  movieId?: string;
}

export enum VideoType {
  MAIN = 'MAIN',
  EXTRA = 'EXTRA',
}

export interface WatchList {
  id: string;
  userId: string;
  seriesId?: string;
  seasonId?: string;
  episodeId?: string;
  episode?: Episode;
  movieId?: string;
  movie?: Movie;
  videoId?: string;
  video?: Video;
  timeWatched: number;
  watched: boolean;
  lastWatched: string;
}
