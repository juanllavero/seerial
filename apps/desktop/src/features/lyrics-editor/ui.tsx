import { type ReactNode, useEffect, useRef } from 'react';

/** A line of the key legend at the bottom of every screen. */
export interface KeyHint {
  keys: string;
  label: string;
}

export function KeyHints({ hints }: { hints: KeyHint[] }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-[3dvh] gap-y-[0.6dvh] border-t border-white/10 px-[4dvh] py-[1.6dvh]">
      {hints.map((hint) => (
        <div key={hint.keys + hint.label} className="flex items-center gap-[1dvh]">
          <kbd className="rounded-[0.8dvh] border border-white/20 bg-white/10 px-[1dvh] py-[0.3dvh] text-[1.5dvh] font-semibold">
            {hint.keys}
          </kbd>
          <span className="text-[1.6dvh] text-white/65">{hint.label}</span>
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
      <div className="shrink-0 px-[6dvh] pt-[4dvh] pb-[2dvh]">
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
    <span
      className={`rounded-full px-[1.2dvh] py-[0.3dvh] text-[1.5dvh] font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/** A transient message at the bottom of the screen. */
export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed bottom-[10dvh] left-1/2 z-10 -translate-x-1/2 rounded-full bg-white px-[3dvh] py-[1.2dvh] text-[2dvh] font-medium text-black shadow-xl">
      {message}
    </div>
  );
}
