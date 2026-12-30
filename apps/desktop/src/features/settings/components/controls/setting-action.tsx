import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { ChevronRight } from 'lucide-react';
import { memo } from 'react';
import { Tertiary } from '@/shared/components/text';
import { getSettingRowClass, SETTING_DESCRIPTION_CLASS } from './setting-row-class';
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
      className={`flex items-center gap-4 ${getSettingRowClass(focused)}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Tertiary className="font-semibold text-white">{label}</Tertiary>
        {description && <div className={SETTING_DESCRIPTION_CLASS}>{description}</div>}
      </div>
      <div className="flex min-w-0 max-w-1/2 items-center gap-2">
        <Tertiary className="truncate text-sm text-white/85">{value}</Tertiary>
        <ChevronRight
          size={14}
          className={`shrink-0 transition-opacity ${focused ? 'text-white/85' : 'text-white/40'}`}
        />
      </div>
    </button>
  );
}

export default memo(SettingAction);
