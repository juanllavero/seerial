import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { memo, useEffect } from 'react';
import MenuRow from '@/shared/components/menus/menu-row';
import { NavigationContainer } from '@/shared/components/navigation';

interface LyricsOption {
  label: string;
  available: boolean;
  selected: boolean;
}

interface LyricsOptionsMenuProps {
  open: boolean;
  triggerFocusKey: string;
  pronunciationOption: LyricsOption;
  translationOption: LyricsOption;
  onTogglePronunciation: () => void;
  onToggleTranslation: () => void;
  onClose: () => void;
}

function LyricsOptionsMenu({
  open,
  triggerFocusKey,
  pronunciationOption,
  translationOption,
  onTogglePronunciation,
  onToggleTranslation,
  onClose,
}: LyricsOptionsMenuProps) {
  const pronunciationFocusKey = `${triggerFocusKey}-pronunciation`;
  const translationFocusKey = `${triggerFocusKey}-translation`;

  useEffect(() => {
    if (!open) {
      return;
    }

    const firstFocusKey = pronunciationOption.available
      ? pronunciationFocusKey
      : translationOption.available
        ? translationFocusKey
        : null;

    if (!firstFocusKey) {
      return;
    }

    const focusTimeout = window.setTimeout(() => {
      setFocus(firstFocusKey);
    }, 30);

    return () => {
      window.clearTimeout(focusTimeout);
    };
  }, [
    pronunciationOption.available,
    translationOption.available,
    open,
    pronunciationFocusKey,
    translationFocusKey,
  ]);

  // Left closes the menu, as in the other player menus
  const handleArrowPress = (direction: string) => {
    if (direction === 'left') {
      onClose();
      return false;
    }

    return true;
  };

  return (
    <NavigationContainer
      isFocusBoundary
      focusBoundaryDirections={['up', 'down', 'left', 'right']}
      className="w-[34vh] rounded-[2.6vh] border border-white/15 bg-black/80 p-[1vh] shadow-[0_2vh_6vh_rgba(0,0,0,0.45)] backdrop-blur-xl"
    >
      {/* Options that are not available are not shown */}
      {!!pronunciationOption.available && (
        <MenuRow
          focusKey={pronunciationFocusKey}
          label={pronunciationOption.label}
          isSelected={pronunciationOption.selected}
          onClick={() => {
            onTogglePronunciation();
            onClose();
          }}
          onArrowPress={handleArrowPress}
        />
      )}

      {!!translationOption.available && (
        <MenuRow
          focusKey={translationFocusKey}
          label={translationOption.label}
          isSelected={translationOption.selected}
          onClick={() => {
            onToggleTranslation();
            onClose();
          }}
          onArrowPress={handleArrowPress}
        />
      )}
    </NavigationContainer>
  );
}

export default memo(LyricsOptionsMenu);
