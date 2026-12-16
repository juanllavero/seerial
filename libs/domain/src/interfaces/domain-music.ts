/**
 * Music-only read models served by the `/music` endpoints.
 * They flatten the library structure (all the music libraries a user can read) and carry
 * everything a list row or card needs, so clients do not have to join albums, songs and artists.
 */

export interface MusicArtistRef {
  id: string;
  name: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  /** Performing artists of the track (from the file tags) */
  artists: string[];
  albumId: string | null;
  albumTitle: string | null;
  /** Artists of the album the track belongs to */
  albumArtists: MusicArtistRef[];
  /** Server path or remote URL of the album cover */
  coverSrc: string | null;
  /** Year of its album, or of the file itself when it has no album */
  year?: string | null;
  /** Seconds */
  duration: number;
  trackNumber: number;
  discNumber: number;
  codec: string;
  hasDolbyAtmos: boolean;
  isLossless: boolean;
  hasLyrics?: boolean;
  /** Where the track comes from: the user library (default) or the public catalog */
  source?: 'library' | 'catalog';
  /** Catalog id, for catalog tracks */
  catalogId?: string;
  /** Catalog album and main artist, to open their pages from a catalog track */
  catalogAlbumId?: string | null;
  catalogArtistId?: string | null;
  explicit?: boolean;
}

export interface MusicAlbumSummary {
  id: string;
  libraryId: string;
  title: string;
  year: string;
  genres: string[];
  coverSrc: string | null;
  artists: MusicArtistRef[];
  songCount: number;
  hasDolbyAtmos: boolean;
}

export interface MusicAlbumDetail extends MusicAlbumSummary {
  description: string;
  /** Album folder on the server (used for the animated artwork) */
  folder: string;
  /** The folder has a `square_animated_artwork.mp4` */
  hasAnimatedArtwork: boolean;
  /** Seconds */
  totalDuration: number;
  isLossless: boolean;
  tracks: MusicTrack[];
}

export interface MusicArtistSummary {
  id: string;
  name: string;
  albumCount: number;
  /** Cover of one of the artist albums, used until artists have their own pictures */
  imageSrc: string | null;
}

export interface MusicArtistDetail extends MusicArtistSummary {
  albums: MusicAlbumSummary[];
  /** Tracks of the artist (album tracks and tracks where the artist is credited) */
  tracks: MusicTrack[];
}

export interface MusicPlaylistSummary {
  id: string;
  title: string;
  description: string;
  coverSrc: string | null;
  /** Up to 4 album covers, for collage cards */
  images: string[];
  songCount: number;
  isFolderPlaylist: boolean;
  /** The user can rename it, delete it and change its songs */
  canEdit: boolean;
}

export interface CreatePlaylistRequest {
  title: string;
  description?: string;
  /** Songs to start with */
  songIds?: string[];
}

export interface UpdatePlaylistRequest {
  title?: string;
  description?: string;
}

export interface MusicPlaylistDetail extends MusicPlaylistSummary {
  tracks: MusicTrack[];
}

export type PlayContextType =
  | 'album'
  | 'playlist'
  | 'artist'
  | 'catalog-album'
  | 'catalog-artist'
  | 'catalog-playlist';

/** What a song was played from, as shown in "Recently played" */
export interface PlayContext {
  type: PlayContextType;
  id: string;
  title: string;
  subtitle?: string;
  imageSrc?: string | null;
}

export interface PlayEventInput {
  /** Library song, or `catalogTrackId` for catalog tracks */
  songId?: string;
  catalogTrackId?: string;
  /** ms since epoch */
  playedAt: number;
  /** How long it was listened to */
  playedMs: number;
  completed: boolean;
  /** Artist names of the song (used to learn the favourite artists) */
  artists?: string[];
  context?: PlayContext;
}

export interface RecentlyPlayedItem extends PlayContext {
  playedAt: number;
}

export interface MusicPage<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
}

/** Which file of a song to play */
export type MusicStreamVariant = 'auto' | 'original' | 'atmos';

/** Playback capabilities of the client asking for a stream */
export type MusicClientProfile = 'ios' | 'android';

export interface MusicStreamRequest {
  variant?: MusicStreamVariant;
  profile?: MusicClientProfile;
  /** When `variant` is `auto`, whether the client wants the Dolby Atmos version if there is one */
  preferAtmos?: boolean;
}

/**
 * How the server delivers the audio:
 * - passthrough: the original file, untouched (required for Dolby Atmos spatial audio on iOS)
 * - remux: same audio, different container (e.g. E-AC-3 from .mka into .m4a)
 * - transcode: converted to a codec the client can decode
 */
export type MusicStreamMode = 'passthrough' | 'remux' | 'transcode';

export interface MusicStreamDescriptor {
  /** Path relative to the API base, e.g. `/songs/stream?token=...` */
  url: string;
  mode: MusicStreamMode;
  variant: 'original' | 'atmos';
  codec: string;
  container: string;
  channels: number;
  isAtmos: boolean;
  isLossless: boolean;
  /** Content type of the stream, for players that cannot guess it from the URL */
  mimeType: string;
  /** ISO date when the URL stops working; ask for a new one after that */
  expiresAt: string;
}

const LOSSLESS_CODECS = new Set(['flac', 'alac', 'truehd', 'wavpack', 'ape', 'tta', 'mlp']);

/** True for lossless audio codecs as reported by ffprobe (`codec_name`). */
export function isLosslessCodec(codec: string | null | undefined): boolean {
  if (!codec) return false;
  const normalized = codec.toLowerCase();
  return LOSSLESS_CODECS.has(normalized) || normalized.startsWith('pcm_');
}

/** `hi-res` is lossless audio above 48 kHz; `lossless`, lossless up to it (CD quality, 24/48). */
export type AudioQuality = 'lossy' | 'lossless' | 'hi-res';

export function getAudioQuality(
  codec: string | null | undefined,
  sampleRate: number,
): AudioQuality {
  // DSD has no PCM equivalent sample rate to compare: it is always high resolution
  if (codec?.toLowerCase().startsWith('dsd_')) return 'hi-res';
  if (!isLosslessCodec(codec)) return 'lossy';
  return sampleRate > 48_000 ? 'hi-res' : 'lossless';
}

/** What some extra videos belong to: one of the three is given */
export interface ExtrasOwner {
  collectionId?: string;
  albumId?: string;
  playlistId?: string;
}

/** A live performance of a song: a whole video, or the chapter of a longer one (a concert) */
export interface LiveVersion {
  songId: string;
  /** Of the video it is in: the extra or the movie */
  title: string;
  /** The chapter, when it is part of a longer video */
  subtitle?: string;
  year?: number;
  src: string;
  /** Type of the extra it comes from ("live", "concert"). Missing when it is from a movie */
  extraType?: string;
  /** Subtitle of the extra it comes from (second part of its file name) */
  extraSubtitle?: string;
  /** Id of the video, when it is a movie's: the audio and subtitles picked there are used */
  videoId?: string;
  /** The video has a Dolby Atmos audio track */
  hasDolbyAtmos?: boolean;
  /** Seconds. Without them it is the whole video */
  start?: number;
  end?: number;
}

/** The extra video that is the music video of a song */
export interface MusicVideo {
  songId: string;
  title: string;
  subtitle?: string;
  year?: number;
  src: string;
  type: string;
}
