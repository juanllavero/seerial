/**
 * Times of the movement between the home and the details of a title, which are the same page
 * (features/scene): the elements the two share move, and the rest comes in or goes out.
 */
export const HOME_TRANSITION = {
  ease: 'cubic-bezier(0.22, 1, 0.36, 1)',
  /** Header and list leaving the home, or coming back. */
  leaveMs: 450,
  /** Info moving to its place and filling in. */
  infoMs: 800,
  /** Image growing to cover the screen. */
  heroMs: 650,
  /**
   * Coming back, the color behind the image shows first and the image waits this long to start
   * shrinking: otherwise its edges are seen before there is anything behind them.
   */
  gradientLeadMs: 120,
  /**
   * The soft left edge of the image goes away near the end of the movement towards the details
   * (after its delay, in its own time), and comes back quickly when going back.
   */
  edgeFadeOutDelayMs: 100,
  edgeFadeOutMs: 400,
  edgeFadeInMs: 250,
  /** List of episodes: wait after the start of the info movement, and its own duration. */
  listDelayMs: 200,
  listMs: 500,
  /** Everything has finished: input is given back. */
  totalMs: 950,
  /**
   * Input is given back before everything has finished (the visuals do not depend on it):
   * towards the details once the list is out, back home as soon as the list is back, so the
   * focused card can be changed while the rest settles.
   */
  unlockToDetailsMs: 700,
  unlockToHomeMs: 450,
} as const;

/** Height of the logo of a movie in the home: the details page grows it. */
export const HOME_LOGO_HEIGHT = '13.5dvh';
