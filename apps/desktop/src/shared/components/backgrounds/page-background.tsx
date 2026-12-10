import { memo } from 'react';
import BackgroundImage from './background-image';

interface PageBackgroundProps {
  imageSrc?: string;
}

/**
 * What goes over the gradient of the colors of a page (album, playlist, collection): its
 * background image, darkened. Without an image there is nothing to darken: the gradient is the
 * background, and only a veil as light as it needs to be keeps the text legible.
 */
function PageBackground({ imageSrc }: PageBackgroundProps) {
  if (imageSrc) return <BackgroundImage imageSrc={imageSrc} index={0} />;

  return <div className="pointer-events-none absolute inset-0 bg-black/20" style={{ zIndex: 0 }} />;
}

export default memo(PageBackground);
