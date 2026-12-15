import { DESKTOP_PADDING_LEFT } from '@seerial/domain';
import type React from 'react';
import { memo } from 'react';
import { useRomanized } from '@/shared/utils/romanize';

interface AppTextProps {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

const ListTitle = ({ className, style, children, ...props }: AppTextProps) => {
  const romanized = useRomanized(typeof children === 'string' ? children : undefined);

  return (
    <span
      className={`${className} font-semibold text-[3vh] text-white`}
      style={{
        ...style,
        paddingLeft: DESKTOP_PADDING_LEFT,
      }}
      {...props}
    >
      {typeof children === 'string' ? romanized : children}
    </span>
  );
};

export default memo(ListTitle);
