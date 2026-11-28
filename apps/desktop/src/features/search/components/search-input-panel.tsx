import { Clock, Delete, Search, Space, X } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getKeyFocusKey,
  KEYBOARD_CHARACTERS,
  KEYBOARD_COLUMNS,
  type KeyboardAction,
  SEARCH_SIDE_FOCUS_PREFIX,
} from '../constants';
import SearchKey from './search-key';

interface SearchInputPanelProps {
  query: string;
  sideItems: string[];
  sideItemsAreRecent: boolean;
  onCharacter: (character: string) => void;
  onAction: (action: KeyboardAction) => void;
  onSideItemPress: (value: string) => void;
  onLeftPanelFocus: (focusKey: string) => void;
  /** Moves the focus to the results; returns false when there are none. */
  focusResults: () => boolean;
}

const ICON_SIZE = '2.4dvh';

function SearchInputPanel({
  query,
  sideItems,
  sideItemsAreRecent,
  onCharacter,
  onAction,
  onSideItemPress,
  onLeftPanelFocus,
  focusResults,
}: SearchInputPanelProps) {
  const { t } = useTranslation();

  // Right from the rightmost column jumps straight to the first result
  const handleRightEdgeArrow = (direction: string) => {
    if (direction !== 'right') return true;
    focusResults();
    return false;
  };

  return (
    <div className="flex h-full w-[34dvw] shrink-0 flex-col gap-[1.6dvh]">
      <div className="flex h-[7dvh] items-center gap-[1.4dvh] rounded-2xl border border-white/25 bg-black/50 px-[2dvh]">
        <Search size={'2.8dvh'} className="shrink-0 text-white/60" />
        <div className="min-w-0 flex-1 truncate text-[2.8dvh] text-white">
          {query ? (
            <span className="whitespace-pre">{query}</span>
          ) : (
            <span className="text-white/45">{t('searchPlaceholder')}</span>
          )}
          <span className="ml-[0.2dvh] inline-block h-[3dvh] w-[0.3dvh] translate-y-[0.5dvh] animate-pulse bg-white/80" />
        </div>
      </div>

      <div
        className="grid gap-[0.9dvh]"
        style={{ gridTemplateColumns: `repeat(${KEYBOARD_COLUMNS}, minmax(0, 1fr))` }}
      >
        <SearchKey
          focusKey={getKeyFocusKey('space')}
          className="col-span-2"
          label={
            <>
              <Space size={ICON_SIZE} className="shrink-0" />
              <span className="truncate text-[1.9dvh]">{t('searchSpace')}</span>
            </>
          }
          onFocus={onLeftPanelFocus}
          onPress={() => onAction('space')}
        />
        <SearchKey
          focusKey={getKeyFocusKey('delete')}
          className="col-span-2"
          label={
            <>
              <Delete size={ICON_SIZE} className="shrink-0" />
              <span className="truncate text-[1.9dvh]">{t('searchDelete')}</span>
            </>
          }
          onFocus={onLeftPanelFocus}
          onPress={() => onAction('delete')}
        />
        <SearchKey
          focusKey={getKeyFocusKey('clear')}
          className="col-span-2"
          label={
            <>
              <X size={ICON_SIZE} className="shrink-0" />
              <span className="truncate text-[1.9dvh]">{t('searchClear')}</span>
            </>
          }
          onFocus={onLeftPanelFocus}
          onArrowPress={handleRightEdgeArrow}
          onPress={() => onAction('clear')}
        />

        {KEYBOARD_CHARACTERS.map((character, index) => (
          <SearchKey
            key={character}
            focusKey={getKeyFocusKey(character)}
            label={character}
            onFocus={onLeftPanelFocus}
            onArrowPress={
              index % KEYBOARD_COLUMNS === KEYBOARD_COLUMNS - 1 ? handleRightEdgeArrow : undefined
            }
            onPress={() => onCharacter(character)}
          />
        ))}
      </div>

      {sideItems.length > 0 && (
        <div className="flex min-h-0 flex-col gap-[0.8dvh]">
          <span className="pt-[0.6dvh] font-semibold text-[2dvh] text-white/70">
            {sideItemsAreRecent ? t('searchRecent') : t('searchSuggestions')}
          </span>
          {sideItems.map((item, index) => (
            <SearchKey
              key={item}
              focusKey={`${SEARCH_SIDE_FOCUS_PREFIX}${index}`}
              alignStart
              className="h-[4.8dvh]! text-[2dvh]!"
              label={
                <>
                  {sideItemsAreRecent ? (
                    <Clock size={'2.2dvh'} className="shrink-0 opacity-60" />
                  ) : (
                    <Search size={'2.2dvh'} className="shrink-0 opacity-60" />
                  )}
                  <span className="truncate">{item}</span>
                </>
              }
              onFocus={onLeftPanelFocus}
              onArrowPress={handleRightEdgeArrow}
              onPress={() => onSideItemPress(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default memo(SearchInputPanel);
