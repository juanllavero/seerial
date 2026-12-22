import { useTranslation } from 'react-i18next';
import type { Step } from './steps';

/** The steps of the editor, always in sight: the number of each is the key that goes there. */
export default function StepBar({ steps, current }: { steps: Step[]; current: number | null }) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 items-center justify-center gap-[0.8dvh] border-b border-white/10 bg-black/30 px-[3dvh] py-[1dvh]">
      {steps.map((step) => (
        <div
          key={step.number}
          className={`flex items-center gap-[0.8dvh] rounded-[1dvh] px-[1.4dvh] py-[0.6dvh] text-[1.8dvh] ${
            step.number === current
              ? 'bg-white text-black font-semibold'
              : 'bg-white/8 text-white/70'
          }`}
        >
          <div
            className={`rounded-[0.6dvh] px-[0.8dvh] text-[1.5dvh] font-bold ${
              step.number === current ? 'bg-black/15' : 'bg-white/15'
            }`}
          >
            {step.number}
          </div>
          {t(step.label)}
        </div>
      ))}
    </div>
  );
}
