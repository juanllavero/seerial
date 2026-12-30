import type { SkipSegmentKind } from '@seerial/domain';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface SkipSegmentButtonProps {
  kind: SkipSegmentKind | null;
  /** Over the controls when they are shown, in the corner of the bare video otherwise */
  raised: boolean;
  /** The controls have the chapters under them, and are higher */
  overChapters: boolean;
  onSkip: () => void;
}

const LABEL_KEYS: Record<SkipSegmentKind, string> = {
  intro: 'skipIntro',
  recap: 'skipRecap',
  credits: 'skipCredits',
};

/** Button in the bottom right corner that jumps to the end of the intro, recap or credits. */
function SkipSegmentButton({ kind, raised, overChapters, onSkip }: SkipSegmentButtonProps) {
  const { t } = useTranslation();
  const visible = kind !== null;
  const raisedBottom = overChapters ? '31dvh' : '26dvh';
  // The last one shown, so the label stays while the button fades out
  const [shownKind, setShownKind] = useState(kind);
  if (kind && kind !== shownKind) setShownKind(kind);

  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={onSkip}
      aria-hidden={!visible}
      className="fixed right-[4dvh] z-80 flex items-center gap-[1dvh] rounded-xl border border-white/25 bg-black/60 px-[2.4dvh] py-[1.3dvh] text-[2dvh] font-semibold text-white backdrop-blur-md transition-all duration-500 ease-out hover:border-white/60 hover:bg-black/80"
      style={{
        bottom: raised ? raisedBottom : '8dvh',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(1.5dvh)',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      {shownKind ? t(LABEL_KEYS[shownKind]) : ''}
      <svg viewBox="0 0 24 24" className="h-[2.2dvh] w-[2.2dvh] fill-white" aria-hidden="true">
        <path d="M5 5.5v13l9-6.5zM14 5.5v13l9-6.5z" />
      </svg>
    </button>
  );
}

export default memo(SkipSegmentButton);
