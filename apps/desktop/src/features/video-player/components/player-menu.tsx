import { AnimatePresence, domAnimation, LazyMotion, m } from 'framer-motion';
import type { ReactNode } from 'react';
import LiquidGlass from '@/shared/components/glass/liquid-glass';
import {
  MENU_BACKDROP_CLASS,
  MENU_LIST_CLASS,
  MENU_PANEL_CLASS,
  MenuHeader,
} from '@/shared/components/menus/menu-row';
import { NavigationContainer } from '@/shared/components/navigation';

/** Panel that opens above a player button. Sized in dvh to be readable from the sofa. */
export default function PlayerMenu({
  open,
  title,
  hint,
  align = 'right',
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  hint?: string;
  /** Side of the button the panel is attached to */
  align?: 'left' | 'right';
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence>
        {!!open && (
          <>
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className={`${MENU_BACKDROP_CLASS} z-40`}
              onClick={onClose}
            />
            <NavigationContainer
              isFocusBoundary
              className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} bottom-full z-50 mb-[2dvh] w-[min(68dvh,90vw)]`}
            >
              <m.div
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className={`${MENU_PANEL_CLASS} max-h-[72dvh]`}
                onClick={(event) => event.stopPropagation()}
              >
                <LiquidGlass />
                <MenuHeader title={title} hint={hint} />
                <div className={MENU_LIST_CLASS}>{children}</div>
              </m.div>
            </NavigationContainer>
          </>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
