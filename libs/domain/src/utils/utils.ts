import type { Song, SubtitleTrack, Video } from "@seerial/domain";
import { findPreferredAudioIndex, findPreferredSubtitleIndex } from "./track-selection";

/**
 * Fetches data from a given URL and returns the parsed JSON response.
 *
 * @param url - The URL to fetch data from.
 * @returns A promise that resolves to the parsed JSON data.
 */
export const fetcher = (url: string) => fetch(url).then((res) => res.json());

export const iso1to3: Record<string, string> = {
    es: 'spa',
    en: 'eng',
    pt: 'por',
    fr: 'fre',
    de: 'ger',
    it: 'ita',
    ru: 'rus',
    ar: 'ara',
    ja: 'jpn',
    ko: 'kor',
    zh: 'zho',
    hi: 'hin',
    pl: 'pol',
    nl: 'dut',
    sv: 'swe',
    el: 'ell',
    cs: 'ces',
    ro: 'ron',
    fi: 'fin',
    tr: 'tur',
    th: 'tha',
    id: 'ind',
    ms: 'msa',
    ca: 'cat',
};

export const isAbsolutePath = (pathString: string): boolean => {
    const windowsPathRegex = /^[a-zA-Z]:[\\/]/;
    const unixPathRegex = /^\//;

    return windowsPathRegex.test(pathString) || unixPathRegex.test(pathString);
};

export const getImageUrl = (serverUrl: string, imageSrc: string) => {
    return imageSrc
        ? imageSrc.startsWith('http')
            ? imageSrc
            : imageSrc.startsWith('local')
                ? imageSrc.replace('local', '')
                : isAbsolutePath(imageSrc)
                    ? `${serverUrl}/image?path=${encodeURIComponent(imageSrc)}`
                    : `${serverUrl}/${imageSrc.replace('resources/img', 'img')}`
        : '';
};

/**
 * This method is used to delay the execution of a function by a certain amount of milliseconds.
 * @param ms - Number of milliseconds to delay
 * @returns
 */
export const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

//#region DATETIME
export const formatDate = (dateString: string): string => {
    const date = new Date(dateString);

    const monthOptions: Intl.DateTimeFormatOptions = { month: 'short' };

    const month = date.toLocaleString('en-US', monthOptions);
    const day = date.getDate();
    const year = date.getFullYear();

    return `${month} ${day}, ${year}`;
};

/** m:ss, or h:mm:ss from one hour on */
export const formatTime = (time: number) => {
    const total = Math.max(0, Math.floor(time));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const ss = String(seconds).padStart(2, '0');
    if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
    return `${minutes}:${ss}`;
};

export const formatTimeForView = (time: number) => {
    const hours = Math.floor(time / 60);
    const minutes = Math.floor(time % 60);

    if (hours > 0) {
        if (minutes > 0) {
            return `${hours}h ${minutes}m`;
        } else {
            return `${hours}h`;
        }
    } else {
        return `${minutes}m`;
    }
};

export const getOnlyYear = (date: string) => {
    const year = new Date(date).getFullYear();
    return year;
};
//#endregion

export const getAudioTrack = (prefAudioLan: string, video: Video) => {
    if (!video.audioTracks || video.audioTracks.length === 0) return null;

    if (
        video.selectedAudioTrack != null &&
        video.selectedAudioTrack >= 0 &&
        video.selectedAudioTrack < video.audioTracks.length
    ) {
        return video.audioTracks[video.selectedAudioTrack];
    }

    return video.audioTracks[findPreferredAudioIndex(video.audioTracks, prefAudioLan)];
};

const LATIN_SPANISH_PATTERN = /latin|lat|LAT|latam|lat_am|latino|latinoam[eé]rica/i;

export const isLatinSpanishTrack = (track: { languageTag: string; title?: string }): boolean => {
    if (track.languageTag !== 'spa') return false;
    return LATIN_SPANISH_PATTERN.test(track.title ?? '');
};

function resolveStoredSubtitleTrack(video: Video): SubtitleTrack | null | undefined {
    if (video.selectedSubtitleTrack == null) return undefined;
    if (video.selectedSubtitleTrack === -1) return null;
    if (video.selectedSubtitleTrack >= 0 && video.selectedSubtitleTrack < (video.subtitleTracks?.length ?? 0)) {
        return (video.subtitleTracks ?? [])[video.selectedSubtitleTrack];
    }
    return undefined;
}

/**
 * The subtitle track of a video: the one stored in it (picked by the user, or chosen when the video
 * was scanned) or, when there is none, the one the library preferences ask for.
 * `prefAudioLan` is needed by the "foreign audio" mode, which depends on the selected audio.
 *
 * @returns The track, or 'Off' when no subtitles should be shown.
 */
export const getSubtitleTrack = (
    prefSubsLan: string,
    subsMode: string,
    video: Video,
    appLanguage?: string,
    prefAudioLan?: string,
): SubtitleTrack | 'Off' => {
    const offTrack = 'Off';
    if (!video.subtitleTracks || video.subtitleTracks.length === 0) return offTrack;

    const stored = resolveStoredSubtitleTrack(video);
    if (stored !== undefined) return stored ?? offTrack;

    const index = findPreferredSubtitleIndex(
        video.subtitleTracks,
        getAudioTrack(prefAudioLan ?? '', video),
        { preferAudioLan: prefAudioLan, preferSubLan: prefSubsLan, subsMode },
        appLanguage,
    );
    return video.subtitleTracks[index] ?? offTrack;
};

/**
 * Returns the file to play for a song. The Dolby Atmos companion is used only when it
 * is preferred and registered for the song, otherwise the original file is played.
 *
 * @param song - The song to resolve the playback file for.
 * @param preferAtmos - Whether the Dolby Atmos version is preferred.
 */
export const getSongPlaybackFilePath = (
    song: Pick<Song, "fileSrc" | "atmosFileSrc">,
    preferAtmos: boolean,
): string => (preferAtmos && song.atmosFileSrc ? song.atmosFileSrc : song.fileSrc);

/**
 * Gain in dB (zero or negative) to play a song with so both of its versions sound equally loud.
 * The Dolby Atmos version is passed through untouched, so only the original is attenuated.
 */
export const getSongMatchGainDb = (
    song: Pick<Song, "atmosFileSrc" | "atmosMatchGainDb">,
    preferAtmos: boolean,
): number => (preferAtmos && song.atmosFileSrc ? 0 : Math.min(0, song.atmosMatchGainDb ?? 0));

/**
 * Sets a cookie with the given name, value, and expiration time in days.
 *
 * @param name - The name of the cookie.
 * @param value - The value of the cookie.
 * @param maxAgeDays - The maximum age of the cookie in days.
 */
export const setCookie = (name: string, value: string, maxAgeDays: number) => {
    const maxAge = maxAgeDays * 24 * 60 * 60;
    // biome-ignore lint/suspicious/noDocumentCookie: cookie utility
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; samesite=strict`;
}

/**
 * Clears a cookie by setting its max-age to 0, effectively deleting it from the browser.
 * @param name - The name of the cookie to clear.
 */
export const clearCookie = (name: string) => {
    // To delete a cookie, set its max-age to 0
    // biome-ignore lint/suspicious/noDocumentCookie: cookie utility
    document.cookie = `${name}=; path=/; max-age=0; samesite=strict`;
}