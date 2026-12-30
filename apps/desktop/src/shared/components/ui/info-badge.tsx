import type { ReactNode } from 'react';

/** Outlined box of the info row (remaining time, downloads), as the format badges of the details. */
export default function InfoBadge({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[2.7dvh] shrink-0 items-center gap-[0.8dvh] whitespace-nowrap rounded-[0.5dvh] border border-stone-300/60 px-[0.9dvh] font-semibold text-[1.5dvh] text-stone-300 leading-none">
      {children}
    </div>
  );
}
