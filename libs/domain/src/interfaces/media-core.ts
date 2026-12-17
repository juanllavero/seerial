import type { AudioQuality } from './domain-music';
export interface CastData {
    name: string;
    character: string;
    profileImage: string;
}

export interface CollectionData {
    id: string;
    title: string;
    images: {
        poster?: string | null;
        background?: string | null;
        images: string[];
    };
    musicPosterSrc?: string;
    numberOfItems: number;
}

export interface LibraryItem {
    id: string;
    title: string;
    years?: string;
    coverSrc?: string;
    backgroundSrc?: string;
    /** Up to 4 item cover paths for client-side collage rendering (collections only). */
    images?: string[];
    numberOfItems: number;
    order: number;
    watched: boolean;
    remainingItems: number;
    /** Albums and music collections: at least one song (or album) is Dolby Atmos. */
    hasDolbyAtmos?: boolean;
    /** Albums and music collections: quality of their best song. */
    audioQuality?: AudioQuality;
    analyzingFiles: boolean;
    type: ItemType;
    details: DetailsData | null;
    currentSeasonNumber?: number;
    collectionId?: string;
}

export interface DetailsData {
    title: string;
    subtitle?: string;
    tagline?: string;
    year?: string;
    genres: string;
    score?: number;
    imdbScore?: number;
    description: string;
    directedBy?: string;
    createdBy?: string;
    watched?: boolean;
    coverSrc?: string;
    logoSrc?: string;
    backgroundSrc?: string;
}

export interface ContinueWatchingVideoDTO {
    id: string;
    title: string;
    subtitle?: string;
    episodeNumber?: number;
    seasonNumber?: number;
    date: string;
    duration: number;
    timeWatched: number;
    genres: string[];
    overview: string;
    backgroundImage: string;
    posterImage: string;
    logoImage: string;
    /** The movie shows its title next to the logo */
    titleWithLogo?: boolean;
    videoImage: string;
    movieId?: string;
    episodeId?: string;
    seriesId?: string;
    videoId: string;
    details: DetailsData | null;
}


export type ItemType = "series" | "movie" | "album" | "collection" | "playlist";

export type LibraryType = "Shows" | "Movies" | "Music";

export enum LibraryContentItemType {
    COLLECTION = "collection",
    MOVIE = "movie",
    SERIES = "show",
    ALBUM = "album",
}