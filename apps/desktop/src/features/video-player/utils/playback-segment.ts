/**
 * A part of the file that plays as if it were the whole video: a chapter of a concert. The player
 * works with times relative to it (the bar starts at 0 and ends where the part does), and mpv
 * with the ones of the file.
 */
export interface PlaybackSegment {
  start: number;
  end: number;
}

let active: PlaybackSegment | null = null;

export const setPlaybackSegment = (segment: PlaybackSegment | null) => {
  active = segment;
};

export const getPlaybackSegment = () => active;

/** Time of the file → time of the part */
export const toSegmentTime = (time: number) => (active ? Math.max(0, time - active.start) : time);

/** Time of the part → time of the file */
export const toFileTime = (time: number) => (active ? time + active.start : time);

/** Length of the part, or of the whole file when there is no part */
export const toSegmentDuration = (duration: number) =>
  active ? Math.min(active.end, duration || active.end) - active.start : duration;
