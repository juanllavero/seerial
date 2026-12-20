import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { memo, useEffect } from 'react';
import MenuRow, { MENU_PANEL_CLASS } from '@/shared/components/menus/menu-row';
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
  /** Opens the editor of the lyrics (administrators) */
  editOption?: { label: string; onSelect: () => void };
  onTogglePronunciation: () => void;
  onToggleTranslation: () => void;
  onClose: () => void;
}

function LyricsOptionsMenu({
  open,
  triggerFocusKey,
  pronunciationOption,
  translationOption,
  editOption,
  onTogglePronunciation,
  onToggleTranslation,
  onClose,
}: LyricsOptionsMenuProps) {
  const pronunciationFocusKey = `${triggerFocusKey}-pronunciation`;
  const translationFocusKey = `${triggerFocusKey}-translation`;
  const editFocusKey = `${triggerFocusKey}-edit`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the edit row is always there for administrators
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
    editOption,
    editFocusKey,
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
      className={`${MENU_PANEL_CLASS} w-[34vh] p-[1vh]`}
    >
      {/* Options that are not available are not shown */}
      {!!pronunciationOption.available && (
        <MenuRow
          focusKey={pronunciationFocusKey}
          label={pronunciationOption.label}
          isSelected={pronunciationOption.selected}
          onClick={() => {
            onTogglePronunciation();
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
          }}
          onArrowPress={handleArrowPress}
        />
      )}

      {!!editOption && (
        <MenuRow
          focusKey={editFocusKey}
          label={editOption.label}
          isSelected={false}
          onClick={editOption.onSelect}
          onArrowPress={handleArrowPress}
        />
      )}
    </NavigationContainer>
  );
}

export default memo(LyricsOptionsMenu);
