import type { ReactNode } from 'react';

/** Rows of the settings that go together, in one box, with an optional title over it. */
export default function SettingsGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="mb-[1.6dvh] last:mb-0">
      {!!title && (
        <div className="px-[1.8dvh] pb-[0.7dvh] font-semibold text-[1.6dvh] text-white/75">
          {title}
        </div>
      )}
      <div className="flex flex-col rounded-[1.4dvh] bg-white/6">{children}</div>
    </section>
  );
}
