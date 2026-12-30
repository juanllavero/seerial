import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import LiquidGlass from '@/shared/components/glass/liquid-glass';
import { MENU_BACKDROP_CLASS, MENU_PANEL_CLASS } from '@/shared/components/menus/menu-row';
import { NavigationContainer } from '@/shared/components/navigation';
import { useKeyboardShortcut } from '@/shared/hooks/use-keyboard-shortcut';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import SettingsCategoryContent from './settings-category-content';
import SettingsCategoryList from './settings-category-list';
import type { OptionsRequest } from './settings-options-context';
import { SettingsOptionsContext } from './settings-options-context';
import SettingsOptionsPanel from './settings-options-panel';

export type SettingsCategory = 'general' | 'appearance' | 'audio' | 'video' | 'account' | 'about';

const CATEGORIES: SettingsCategory[] = [
  'general',
  'appearance',
  'audio',
  'video',
  'account',
  'about',
];

const FIRST_CATEGORY_KEY = `settings-category-${CATEGORIES[0]}`;

const SLIDE_TRANSITION = { duration: 0.3, ease: [0.32, 0.72, 0, 1] as const };

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

interface OpenSettingsPanelProps {
  onClose: () => void;
}

function OpenSettingsPanel({ onClose }: OpenSettingsPanelProps) {
  const { t } = useTranslation();
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('general');
  const [optionsData, setOptionsData] = useState<OptionsRequest | null>(null);

  const closeOptions = useCallback(() => {
    const returnKey = optionsData?.returnFocusKey;
    setOptionsData(null);
    if (returnKey) {
      window.requestAnimationFrame(() => setFocus(returnKey));
    }
  }, [optionsData?.returnFocusKey]);

  useKeyboardShortcut({
    key: ['Escape', 'Backspace'],
    enabled: true,
    capture: true,
    onKeyDown: useCallback(
      (e: KeyboardEvent) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (optionsData) {
          closeOptions();
        } else {
          onClose();
        }
      },
      [onClose, optionsData, closeOptions],
    ),
  });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setFocus(FIRST_CATEGORY_KEY);
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  const handleCategorySelect = useCallback((category: SettingsCategory) => {
    setActiveCategory(category);
    setOptionsData(null);
  }, []);

  const optionsCtx = useMemo(() => ({ openOptions: setOptionsData }), []);

  return (
    <>
      {/* Backdrop */}
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className={`${MENU_BACKDROP_CLASS} z-50`}
      />

      {/* Panel — slides in from the right, widens when options open */}
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={SLIDE_TRANSITION}
        className={`${MENU_PANEL_CLASS} fixed inset-y-[3dvh] right-[3dvh] z-50 w-[96dvh]`}
      >
        <LiquidGlass />
        <NavigationContainer
          isFocusBoundary
          customFocusKey={NavigationFocusKeys.settings.container}
          className="flex h-full w-full overflow-hidden"
        >
          <SettingsOptionsContext.Provider value={optionsCtx}>
            {/* Categories sidebar */}
            <NavigationContainer
              customFocusKey="settings-sidebar"
              isFocusBoundary
              focusBoundaryDirections={['left', 'up', 'down']}
              className="flex w-[15.6dvh] shrink-0 flex-col pt-[7.4dvh] pr-[2dvh] pl-[2dvh]"
            >
              <SettingsCategoryList
                categories={CATEGORIES}
                activeCategory={activeCategory}
                onCategorySelect={handleCategorySelect}
              />
            </NavigationContainer>

            {/* Content area */}
            <NavigationContainer
              customFocusKey="settings-content"
              isFocusBoundary
              focusBoundaryDirections={['up', 'down']}
              className="min-w-0 flex-1 overflow-y-auto scroll-py-[2dvh] py-[2dvh] pr-[2dvh] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <h1 className="px-[1.8dvh] pb-[1.8dvh] font-bold text-[2.7dvh] text-white leading-tight">
                {t('settings')}
              </h1>
              <SettingsCategoryContent category={activeCategory} />
            </NavigationContainer>

            {/* Options panel (third pane) */}
            <SettingsOptionsPanel data={optionsData} onClose={closeOptions} />
          </SettingsOptionsContext.Provider>
        </NavigationContainer>
      </m.div>
    </>
  );
}

function SettingsPanel({ open, onClose }: SettingsPanelProps) {
  return createPortal(
    <LazyMotion features={domAnimation}>
      <AnimatePresence>{open && <OpenSettingsPanel onClose={onClose} />}</AnimatePresence>
    </LazyMotion>,
    document.body,
  );
}

export default memo(SettingsPanel);
