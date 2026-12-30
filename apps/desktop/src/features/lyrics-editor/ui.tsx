import type React from 'react';
import { type ReactNode, useEffect, useRef } from 'react';
import LiquidGlass from '@/shared/components/glass/liquid-glass';
import { MENU_PANEL_CLASS } from '@/shared/components/menus/menu-row';

/** A line of the key legend at the bottom of every screen. */
export interface KeyHint {
  keys: string;
  label: string;
}

export function KeyHints({ hints, compact = false }: { hints: KeyHint[]; compact?: boolean }) {
  return (
    <div
      className={`flex shrink-0 flex-wrap items-center justify-center gap-x-[3dvh] gap-y-[0.6dvh] border-t border-white/10 px-[4dvh] ${compact ? 'py-[0.8dvh]' : 'py-[1.6dvh]'}`}
    >
      {hints.map((hint) => (
        <div key={hint.keys + hint.label} className="flex items-center gap-[1dvh]">
          <kbd className="rounded-[0.8dvh] border border-white/20 bg-white/10 px-[1dvh] py-[0.3dvh] text-[1.5dvh] font-semibold">
            {hint.keys}
          </kbd>
          <div className="text-[1.6dvh] text-white/65">{hint.label}</div>
        </div>
      ))}
    </div>
  );
}

export function EditorShell({
  title,
  subtitle,
  hints,
  children,
}: {
  title: string;
  subtitle?: string;
  hints: KeyHint[];
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-[6dvh] pt-[3dvh] pb-[2dvh]">
        <div className="text-[3.4dvh] font-semibold">{title}</div>
        {subtitle && <div className="mt-[0.4dvh] text-[2dvh] text-white/60">{subtitle}</div>}
      </div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      <KeyHints hints={hints} />
    </div>
  );
}

/** Keeps the selected child of a scrolling list in view. */
export function useScrollSelected<T extends HTMLElement>(selectedKey: unknown) {
  const ref = useRef<T | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs whenever the selection changes
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedKey]);
  return ref;
}

export function Chip({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'warn' | 'good';
}) {
  const tones = {
    neutral: 'bg-white/10 text-white/75',
    accent: 'bg-(--app-color)/25 text-white',
    warn: 'bg-amber-400/20 text-amber-200',
    good: 'bg-emerald-400/20 text-emerald-200',
  };
  return (
    <div
      className={`rounded-full px-[1.2dvh] py-[0.3dvh] text-[1.5dvh] font-medium ${tones[tone]}`}
    >
      {children}
    </div>
  );
}

/** A transient message at the bottom of the screen. */
export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed top-[13dvh] left-1/2 z-30 -translate-x-1/2 rounded-full bg-white px-[3dvh] py-[1.2dvh] text-[2dvh] font-medium text-black shadow-xl">
      {message}
    </div>
  );
}

/**
 * Something that can be clicked with the mouse. The keyboard has its own keys for all of it, so it
 * never takes the focus: the field being written in keeps it.
 */
export function Press({
  onPress,
  onDoublePress,
  className = '',
  style,
  title,
  children,
}: {
  onPress: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onDoublePress?: () => void;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      title={title}
      className={`cursor-pointer text-left ${className}`}
      style={style}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
      onDoubleClick={onDoublePress}
    >
      {children}
    </button>
  );
}

/** A key and what it does, big enough to be read without looking for it */
export function KeyRow({ keys, label, strong }: { keys: string; label: string; strong?: boolean }) {
  return (
    <div className="flex items-center gap-[1.2dvh]">
      <kbd
        className={`min-w-[8dvh] shrink-0 rounded-[0.8dvh] border px-[1dvh] py-[0.4dvh] text-center text-[1.8dvh] font-bold ${
          strong ? 'border-white bg-white text-black' : 'border-white/30 bg-white/10'
        }`}
      >
        {keys}
      </kbd>
      <div className="min-w-0 truncate text-[1.9dvh] text-white/85">{label}</div>
    </div>
  );
}

export interface MenuItem {
  id: string;
  label: string;
  detail?: string;
  /** The key that does the same from the editor */
  shortcut?: string;
  /** What +/- and the arrows change */
  adjust?: (direction: 1 | -1) => void;
  run?: () => void;
}

/** A list in the middle of the screen: one column, so up and down go where they look like going */
export function MenuPopup({
  title,
  subtitle,
  items,
  index,
  onChoose,
  onClose,
}: {
  title: string;
  subtitle?: string;
  items: MenuItem[];
  index: number;
  onChoose: (item: MenuItem, index: number) => void;
  onClose: () => void;
}) {
  const selectedRef = useScrollSelected<HTMLDivElement>(index);
  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center">
      <Press onPress={onClose} className="absolute inset-0 cursor-default! bg-black/40">
        {null}
      </Press>
      <div className={`${MENU_PANEL_CLASS} max-h-[86dvh] w-[66dvh] p-[1.4dvh]`}>
        <LiquidGlass />
        <div className="shrink-0 px-[1.6dvh] pt-[1dvh] pb-[1.2dvh]">
          <div className="text-[2.4dvh] font-bold">{title}</div>
          {subtitle && <div className="truncate text-[1.7dvh] text-white/70">{subtitle}</div>}
        </div>
        <div className="min-h-0 overflow-y-auto">
          {items.map((item, i) => (
            <div key={item.id} ref={i === index ? selectedRef : undefined}>
              <Press
                onPress={() => onChoose(item, i)}
                className={`mb-[0.5dvh] flex w-full items-center justify-between gap-[2dvh] rounded-[1.4dvh] px-[2dvh] py-[1dvh] ${
                  i === index
                    ? 'bg-white/13 ring-[0.22dvh] ring-white ring-inset'
                    : 'hover:bg-white/8'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[2dvh] font-semibold">{item.label}</div>
                  {item.detail && <div className="text-[1.5dvh] text-white/70">{item.detail}</div>}
                </div>
                {item.adjust ? (
                  <kbd className="shrink-0 text-[1.6dvh] font-bold text-white/60">← →</kbd>
                ) : (
                  item.shortcut && (
                    <kbd className="shrink-0 rounded-[0.8dvh] border border-white/30 bg-white/10 px-[1dvh] py-[0.2dvh] text-[1.7dvh] font-bold">
                      {item.shortcut}
                    </kbd>
                  )
                )}
              </Press>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface EditorTab {
  /** The digit that goes there */
  number: number;
  label: string;
  detail?: string;
}

/** The parts of the editor, always in sight: the number of each is the key that goes there */
export function EditorTabs({
  tabs,
  current,
  onSelect,
}: {
  tabs: EditorTab[];
  current: number;
  onSelect: (number: number) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-[0.8dvh]">
      {tabs.map((tab) => {
        const active = tab.number === current;
        return (
          <Press
            key={tab.number}
            onPress={() => onSelect(tab.number)}
            className={`flex items-center gap-[0.9dvh] rounded-full px-[1.6dvh] py-[0.7dvh] text-[1.8dvh]! transition-colors ${
              active ? 'bg-white font-semibold! text-black' : 'bg-white/8 text-white/75'
            }`}
          >
            <kbd
              className={`rounded-full px-[0.8dvh] text-[1.4dvh] font-bold ${active ? 'bg-black/12' : 'bg-white/15'}`}
            >
              {tab.number}
            </kbd>
            {tab.label}
            {tab.detail && (
              <div className={`text-[1.5dvh] ${active ? 'text-black/55' : 'text-white/45'}`}>
                {tab.detail}
              </div>
            )}
          </Press>
        );
      })}
    </div>
  );
}
