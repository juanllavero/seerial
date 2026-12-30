import { memo, useState } from 'react';
import { NavigationButton } from '@/shared/components/navigation';
import Tertiary from '@/shared/components/text/tertiary';
import { NavigationFocusKeys } from '@/shared/navigation/constants';

interface AlbumDescriptionProps {
  text: string;
  onClick: () => void;
  onFocus: () => void;
}

/** First lines of the description, at the top of the right column. It opens the whole text. */
function AlbumDescription({ text, onClick, onFocus }: AlbumDescriptionProps) {
  const [focused, setFocused] = useState(false);

  return (
    <NavigationButton
      customKey={NavigationFocusKeys.details.descriptionButton}
      title={text}
      onClick={onClick}
      onFocus={() => {
        setFocused(true);
        onFocus();
      }}
      onBlur={() => setFocused(false)}
      // Nothing is above it: "up" stays
      onArrowPress={(direction) => direction !== 'up'}
      variant="ghost"
      className="w-full shrink-0 max-h-none! justify-start! items-start! rounded-lg! px-[2.5dvh]! py-[1dvh]! whitespace-normal!"
    >
      <Tertiary
        className="line-clamp-3 text-left text-[2.1vh]!"
        style={{ color: focused ? 'var(--text-primary)' : 'var(--text-secondary)' }}
      >
        {text}
      </Tertiary>
    </NavigationButton>
  );
}

export default memo(AlbumDescription);
