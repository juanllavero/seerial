import { FocusContext, setFocus, useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import { Check } from 'lucide-react';
import { memo, useCallback, useEffect } from 'react';
import { scrollFocusedRowIntoView } from '@/shared/components/menus/menu-row';
import { MENU_ROW_ATTRIBUTE, wrapMenuFocus } from '@/shared/components/menus/wrap-menu-focus';
import { Tertiary } from '@/shared/components/text';
import type { OptionsRequest } from './settings-options-context';

const SLIDE_TRANSITION = { duration: 0.3, ease: [0.32, 0.72, 0, 1] as const };

interface OptionItemProps {
  focusKey: string;
  label: string;
  selected: boolean;
  onSelect: () => void;
  onGoBack: () => void;
}

function OptionItem({ focusKey, label, selected, onSelect, onGoBack }: OptionItemProps) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: onSelect,
    onFocus: () => scrollFocusedRowIntoView(focusKey),
    onArrowPress: (direction, _props, details): boolean => {
      if (direction === 'left') {
        onGoBack();
        return false;
      }
      return !wrapMenuFocus(ref.current, direction, (details.pressedKeys[direction] ?? 0) > 1);
    },
  });

  return (
    <button
      ref={ref}
      type="button"
      {...MENU_ROW_ATTRIBUTE}
      data-focus-key={focusKey}
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-[1.4dvh] px-[1.4dvh] py-[1.2dvh] text-left ${
        focused ? 'bg-white/13 ring-[0.22dvh] ring-white ring-inset' : 'hover:bg-white/5'
      }`}
    >
      <span className="flex-1 font-semibold text-[1.9dvh]">{label}</span>
      {selected && <Check className="size-[2.2dvh]! shrink-0 text-app-color" strokeWidth={2.5} />}
    </button>
  );
}

interface SettingsOptionsPanelProps {
  data: OptionsRequest | null;
  onClose: () => void;
}

function SettingsOptionsPanel({ data, onClose }: SettingsOptionsPanelProps) {
  const { ref, focusKey } = useFocusable({
    focusKey: 'settings-options-panel',
    trackChildren: true,
    saveLastFocusedChild: true,
    onArrowPress: (direction) => {
      if (direction === 'left') {
        onClose();
        return false;
      }
      return true;
    },
  });

  const firstOptionKey = data ? `settings-option-0` : '';

  useEffect(() => {
    if (data) {
      const frame = window.requestAnimationFrame(() => {
        setFocus(firstOptionKey);
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [data, firstOptionKey]);

  const handleSelect = useCallback(
    (value: string) => {
      data?.onChange(value);
      onClose();
    },
    [data, onClose],
  );

  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence>
        {data && (
          <m.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={SLIDE_TRANSITION}
            className="shrink-0 overflow-hidden border-l border-white/14"
          >
            <FocusContext.Provider value={focusKey}>
              <div ref={ref} className="flex h-full w-64 flex-col">
                <div className="px-[2.2dvh] pt-[2.4dvh] pb-[1.2dvh]">
                  <Tertiary className="font-bold text-white">{data.label}</Tertiary>
                </div>
                <div className="flex flex-1 flex-col gap-0.5 overflow-y-auto scroll-py-4 px-2 pb-4">
                  {data.options.map((option, i) => (
                    <OptionItem
                      key={option.value}
                      focusKey={`settings-option-${i}`}
                      label={option.label}
                      selected={option.value === data.value}
                      onSelect={() => handleSelect(option.value)}
                      onGoBack={onClose}
                    />
                  ))}
                </div>
              </div>
            </FocusContext.Provider>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}

export default memo(SettingsOptionsPanel);
