import type React from 'react';
import { memo } from 'react';
import { useRomanized } from '@/shared/utils/romanize';

interface AppTextProps {
  className?: string;
  style?: React.CSSProperties;
  noShadow?: boolean;
  children: React.ReactNode;
}

const Secondary = ({ className, style, noShadow, children, ...props }: AppTextProps) => {
  const romanized = useRomanized(typeof children === 'string' ? children : undefined);

  return (
    <span
      className={`${className} font-medium text-[2.5vh] text-neutral-200`}
      style={style}
      {...props}
    >
      {typeof children === 'string' ? romanized : children}
    </span>
  );
};

export default memo(Secondary);
