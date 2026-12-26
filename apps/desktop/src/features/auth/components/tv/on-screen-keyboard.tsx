import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { ArrowBigUp, Check, Delete, Space } from 'lucide-react';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const COLUMNS = 10;

const LETTERS = [
  '1234567890'.split(''),
  'qwertyuiop'.split(''),
  'asdfghjklñ'.split(''),
  'zxcvbnm.-_'.split(''),
];

/** Names of the positions of the grid, the same on both pages. */
const LETTER_KEYS = LETTERS.flat();

const SYMBOLS = [
  '1234567890'.split(''),
  ['!', '@', '#', '$', '%', '&', '*', '(', ')', '='],
  ['+', '?', '/', ':', ';', ',', "'", '"', '~', '^'],
  ['[', ']', '{', '}', '<', '>', '|', '\\', '¿', '¡'],
];

interface OnScreenKeyboardProps {
  /** Prefix of the focus keys, so two keyboards never share one. */
  id: string;
  onCharacter: (character: string) => void;
  onDelete: () => void;
  /** The "done" key: usually the action of the form. */
  onDone: () => void;
  doneLabel?: string;
}

export const getKeyboardFocusKey = (id: string, key = 'q') => `${id}-key-${key}`;

/**
 * Keyboard to type with the arrows and Enter of a gamepad or remote. Letters, numbers, a shift
 * that lasts one character (or stays on with two presses) and a page of symbols.
 */
function OnScreenKeyboard({ id, onCharacter, onDelete, onDone, doneLabel }: OnScreenKeyboardProps) {
  const { t } = useTranslation();
  const [shift, setShift] = useState<'off' | 'once' | 'lock'>('off');
  const [symbols, setSymbols] = useState(false);

  const rows = symbols ? SYMBOLS : LETTERS;

  const type = (character: string) => {
    onCharacter(shift === 'off' ? character : character.toUpperCase());
    if (shift === 'once') setShift('off');
  };

  const toggleShift = () =>
    setShift((current) => {
      if (current === 'off') return 'once';
      if (current === 'once') return 'lock';
      return 'off';
    });

  return (
    <div
      className="grid w-[44dvw] max-w-[96dvh] gap-[0.9dvh] rounded-[3dvh] bg-black/30 p-[1.8dvh] ring-1 ring-white/10 backdrop-blur-sm"
      style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}
    >
      {rows.flat().map((character, index) => (
        <Key
          // By position, not by character: the focus stays in place when the page changes
          key={LETTER_KEYS[index]}
          focusKey={getKeyboardFocusKey(id, LETTER_KEYS[index])}
          label={shift === 'off' ? character : character.toUpperCase()}
          onPress={() => type(character)}
        />
      ))}

      <Key
        focusKey={getKeyboardFocusKey(id, 'shift')}
        span={2}
        highlighted={shift !== 'off'}
        label={
          <ArrowBigUp
            size="2.8dvh"
            fill={shift === 'lock' ? 'currentColor' : 'none'}
            className="shrink-0"
          />
        }
        onPress={toggleShift}
      />
      <Key
        focusKey={getKeyboardFocusKey(id, 'symbols')}
        span={2}
        highlighted={symbols}
        label={symbols ? 'abc' : '#+='}
        onPress={() => setSymbols((current) => !current)}
      />
      <Key
        focusKey={getKeyboardFocusKey(id, 'space')}
        span={2}
        label={<Space size="2.6dvh" className="shrink-0" />}
        onPress={() => onCharacter(' ')}
      />
      <Key
        focusKey={getKeyboardFocusKey(id, 'delete')}
        span={2}
        label={
          <>
            <Delete size="2.6dvh" className="shrink-0" />
            <div className="truncate text-[1.8dvh]">{t('keyboardDelete')}</div>
          </>
        }
        onPress={onDelete}
      />
      <Key
        focusKey={getKeyboardFocusKey(id, 'done')}
        span={2}
        accent
        label={
          <>
            <Check size="2.6dvh" className="shrink-0" />
            <div className="truncate text-[1.8dvh]">{doneLabel ?? t('keyboardDone')}</div>
          </>
        }
        onPress={onDone}
      />
    </div>
  );
}

interface KeyProps {
  focusKey: string;
  label: React.ReactNode;
  span?: number;
  /** A mode that is on (shift, symbols). */
  highlighted?: boolean;
  /** The key that ends the typing. */
  accent?: boolean;
  onPress: () => void;
}

const Key = memo(function Key({
  focusKey,
  label,
  span = 1,
  highlighted = false,
  accent = false,
  onPress,
}: KeyProps) {
  const { ref, focused, focusSelf } = useFocusable<object, HTMLButtonElement>({
    focusKey,
    onEnterPress: onPress,
  });

  let colors = 'bg-white/[0.08] text-white';
  if (focused) colors = 'scale-110 bg-white text-black shadow-[0_0.8dvh_2dvh_rgba(0,0,0,0.5)] z-10';
  else if (accent) colors = 'bg-app-color/25 text-app-color';
  else if (highlighted) colors = 'bg-white/25 text-white';

  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      data-focus-key={focusKey}
      onMouseEnter={() => focusSelf()}
      onClick={onPress}
      style={{ gridColumn: `span ${span} / span ${span}` }}
      className={`relative flex h-[5.6dvh] min-w-0 items-center justify-center gap-[0.8dvh] overflow-hidden rounded-xl transition-[transform,background-color,color] duration-100 ${colors}`}
    >
      {typeof label === 'string' ? <div className="text-[2.4dvh] font-medium">{label}</div> : label}
    </button>
  );
});

export default memo(OnScreenKeyboard);
