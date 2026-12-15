import type React from 'react';
import { memo } from 'react';
import { useRomanized } from '@/shared/utils/romanize';

interface AppTextProps {
  className?: string;
  style?: React.CSSProperties;
  noShadow?: boolean;
  children: React.ReactNode;
}

const Tertiary = ({ className, style, noShadow, children, ...props }: AppTextProps) => {
  const romanized = useRomanized(typeof children === 'string' ? children : undefined);

  return (
    <span
      className={`${className} font-medium text-[1.9vh] text-neutral-200`}
      style={style}
      {...props}
    >
      {typeof children === 'string' ? romanized : children}
    </span>
  );
};

export default memo(Tertiary);
