import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { ChevronRight } from 'lucide-react';
import { memo } from 'react';
import { Tertiary } from '@/shared/components/text';
import { useScrollIntoViewOnFocus } from './use-scroll-into-view-on-focus';

interface SettingActionProps {
  focusKey: string;
  label: string;
  description?: string;
  value: string;
  onPress: () => void;
}

/** A row that does something when pressed. Same look as the rest of the settings. */
function SettingAction({ focusKey, label, description, value, onPress }: SettingActionProps) {
  const { ref, focused } = useFocusable({ focusKey, onEnterPress: onPress });
  useScrollIntoViewOnFocus(ref, focused);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onPress}
      className={`mb-2 flex w-full cursor-pointer items-center gap-4 rounded-xl border px-5 py-4 text-left transition-colors ${
        focused ? 'border-white/30 bg-white/15' : 'border-white/5 bg-white/5 hover:border-white/10'
      }`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Tertiary className="font-medium text-white">{label}</Tertiary>
        {description && <div className="text-lg text-white/40">{description}</div>}
      </div>
      <div className="flex min-w-0 max-w-1/2 items-center gap-2">
        <Tertiary className="truncate text-sm text-white/70">{value}</Tertiary>
        <ChevronRight
          size={14}
          className={`shrink-0 transition-opacity ${focused ? 'text-white/60' : 'text-white/0'}`}
        />
      </div>
    </button>
  );
}

export default memo(SettingAction);
