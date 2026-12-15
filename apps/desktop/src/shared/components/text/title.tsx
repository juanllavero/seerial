import type React from 'react';
import { memo } from 'react';
import { useRomanized } from '@/shared/utils/romanize';

interface AppTextProps {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

const Title = ({ className, style, children, ...props }: AppTextProps) => {
  const romanized = useRomanized(typeof children === 'string' ? children : undefined);

  return (
    <span className={`${className} font-black text-[6vh] text-white`} style={style} {...props}>
      {typeof children === 'string' ? romanized : children}
    </span>
  );
};

export default memo(Title);
