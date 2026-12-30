import type React from 'react';
import { memo, useState } from 'react';
import Image from '../ui/image';

interface AlignedImageProps {
  imageUrl: string;
  className?: string;
  /** Fixed height, whatever the shape of the image. Without it, it is as big as it can be. */
  height?: string;
  /** Tallest it can be, when the width does not limit it first. */
  maxHeight?: string;
  /** Widest it can be, when it has no fixed height. */
  maxWidth?: string;
}

/** Widest a logo can be by default: close to half of a 16:9 screen. */
const MAX_WIDTH = '80dvh';

/** Width / height of the logos already loaded: one seen before has its size from the start. */
const loadedRatios = new Map<string, number>();

const AlignedImage = ({
  imageUrl,
  className,
  height,
  maxHeight = '33dvh',
  maxWidth = MAX_WIDTH,
}: AlignedImageProps) => {
  const [, setLoadedUrl] = useState<string>();
  const ratio = loadedRatios.get(imageUrl);
  // A wide logo reaches the widest first, and takes only the height that goes with it
  const boxHeight = height ?? (ratio ? `min(${maxHeight}, calc(${maxWidth} / ${ratio}))` : '20dvh');

  const containerStyle: React.CSSProperties = {
    width: '100%',
    maxWidth,
    height: boxHeight,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    // The logo of the home grows into this one
    transition: 'height 500ms ease-in-out, max-width 500ms ease-in-out',
  };

  const imageStyle: React.CSSProperties = {
    height: '100%',
    width: 'auto',
    maxWidth: '100%',
    objectFit: 'contain',
    objectPosition: 'left',
  };

  function handleLoad(event: React.SyntheticEvent) {
    const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
    if (!naturalWidth || !naturalHeight) return;
    loadedRatios.set(imageUrl, naturalWidth / naturalHeight);
    setLoadedUrl(imageUrl);
  }

  return (
    <div className={className} style={containerStyle} onLoad={handleLoad}>
      <Image
        url={imageUrl}
        width="100%"
        height={boxHeight}
        style={imageStyle}
        alt=""
        showSkeleton={false}
        transparent
        eager
      />
    </div>
  );
};

export default memo(AlignedImage);
