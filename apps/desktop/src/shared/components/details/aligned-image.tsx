import type React from 'react';
import { memo } from 'react';
import Image from '../ui/image';

interface AlignedImageProps {
  imageUrl: string;
  className?: string;
  height?: string;
}

const AlignedImage = ({ imageUrl, className, height = '20dvh' }: AlignedImageProps) => {
  const containerStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '80dvh',
    height,
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
  };

  const imageStyle: React.CSSProperties = {
    height,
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
