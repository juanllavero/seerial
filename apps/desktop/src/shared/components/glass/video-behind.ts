import { useEffect } from 'react';

/**
 * Tells the glass that there is a native video behind the page. It is not part of it, so it can be
 * neither blurred nor bent: the glass is darker then, to be read over any scene (global.css).
 */
export function setVideoBehind(source: 'player' | 'theme', isBehind: boolean) {
  document.documentElement.toggleAttribute(`data-${source}-video`, isBehind);
}

/** While the component is mounted, there is a video behind. */
export function useVideoBehind() {
  useEffect(() => {
    setVideoBehind('player', true);
    return () => setVideoBehind('player', false);
  }, []);
}
