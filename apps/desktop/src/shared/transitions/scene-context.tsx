import { createContext, useContext } from 'react';

/**
 * The title scene (features/scene) is a single page for the home and for the details of a title: the
 * image, the info and the rest are the same elements, and the mode only changes what is open.
 */
export type SceneMode = 'home' | 'details';

export interface SceneState {
  mode: SceneMode;
  /** The mode has just changed and everything is still moving. */
  transitioning: boolean;
  /** The home shows the logo of the selected title (movies with one) instead of its name. */
  homeShowsLogo: boolean;
}

export const SceneContext = createContext<SceneState | null>(null);

/** The scene around this component; null outside of it. */
export function useScene(): SceneState | null {
  return useContext(SceneContext);
}
