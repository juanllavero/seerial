import type React from 'react';
import { memo } from 'react';
import Image from '../ui/image';

interface AlignedImageProps {
  imageUrl: string;
  className?: string;
  height?: string;
}

/** Height of the logo in the details page. */
export const DETAILS_LOGO_HEIGHT = '20dvh';

const AlignedImage = ({ imageUrl, className, height = DETAILS_LOGO_HEIGHT }: AlignedImageProps) => {
  const containerStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '80dvh',
    height,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    // The logo of the home grows into this one
    transition: 'height 500ms ease-in-out',
  };

  const imageStyle: React.CSSProperties = {
    height: '100%',
    width: 'auto',
    maxWidth: '100%',
    objectFit: 'contain',
  };

  return (
    <div className={className} style={containerStyle}>
      <Image
        url={imageUrl}
        width="100%"
        height={height}
        style={imageStyle}
        alt=""
        showSkeleton={false}
        tmdbSize="w500"
        transparent
        eager
      />
    </div>
  );
};

export default memo(AlignedImage);
