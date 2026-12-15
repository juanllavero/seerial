import type React from 'react';
import { memo } from 'react';
import { useRomanized } from '@/shared/utils/romanize';

interface AppTextProps {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

const Subtitle = ({ className, style, children, ...props }: AppTextProps) => {
  const romanized = useRomanized(typeof children === 'string' ? children : undefined);

  return (
    <span
      className={`${className} font-bold text-[4vh] pb-3 text-neutral-200`}
      style={style}
      {...props}
    >
      {typeof children === 'string' ? romanized : children}
    </span>
  );
};

export default memo(Subtitle);
