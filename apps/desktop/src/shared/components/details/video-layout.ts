import { DESKTOP_PADDING_LEFT } from '@seerial/domain';

/**
 * Widest the logo, the titles and the description are next to the background video. It takes the
 * right 2/3 of the screen: with the padding of the page, they end where it starts.
 */
export const OVER_VIDEO_MAX_WIDTH = `calc(33.33dvw - ${DESKTOP_PADDING_LEFT})`;
