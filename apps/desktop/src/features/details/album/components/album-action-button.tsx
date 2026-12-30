import { memo, useState } from 'react';
import { NavigationButton } from '@/shared/components/navigation';

interface AlbumActionButtonProps {
  customKey: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  onFocus?: () => void;
  onArrowPress?: (direction: string) => boolean | undefined;
}

/** Spaced capitals with no background; the focused one gets the pill of the song cards. */
function AlbumActionButton({
  customKey,
  label,
  icon,
  onClick,
  onFocus,
  onArrowPress,
}: AlbumActionButtonProps) {
  const [focused, setFocused] = useState(false);

  return (
    <NavigationButton
      customKey={customKey}
      onClick={onClick}
      onFocus={onFocus}
      onFocusChange={setFocused}
      onArrowPress={onArrowPress}
      variant="ghost"
      className="rounded-xl! px-[2.5dvh]! py-[1.2dvh]!"
    >
      {/* Divs: a global rule colours every span */}
      <div
        className={`flex items-center gap-[1.4dvh] font-bold text-[2dvh] uppercase tracking-[0.16em] ${focused ? '' : 'opacity-75'}`}
      >
        {icon}
        <div>{label}</div>
      </div>
    </NavigationButton>
  );
}

export default memo(AlbumActionButton);
