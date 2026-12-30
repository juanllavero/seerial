import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { ChevronRight } from 'lucide-react';
import { memo, useCallback } from 'react';
import { Tertiary } from '@/shared/components/text';
import { useSettingsOptions } from '../settings-options-context';
import { getSettingRowClass, SETTING_DESCRIPTION_CLASS } from './setting-row-class';
import { useScrollIntoViewOnFocus } from './use-scroll-into-view-on-focus';

interface SelectOption {
  label: string;
  value: string;
}

interface SettingSelectProps {
  focusKey: string;
  label: string;
  description?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}

function SettingSelect({
  focusKey,
  label,
  description,
  value,
  options,
  onChange,
}: SettingSelectProps) {
  const currentIndex = options.findIndex((o) => o.value === value);
  const { openOptions } = useSettingsOptions();

  const requestOpen = useCallback(() => {
    openOptions({ options, value, label, onChange, returnFocusKey: focusKey });
  }, [openOptions, options, value, label, onChange, focusKey]);

  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: requestOpen,
    onArrowPress: (direction) => {
      if (direction === 'right') {
        requestOpen();
        return false;
      }
      return true;
    },
  });
  useScrollIntoViewOnFocus(ref, focused);

  const currentLabel = currentIndex >= 0 ? options[currentIndex].label : value;

  return (
    <div ref={ref} className={`flex items-center gap-4 ${getSettingRowClass(focused)}`}>
      <div className="flex flex-1 flex-col gap-0.5">
        <Tertiary className="font-semibold text-white">{label}</Tertiary>
        {description && <div className={SETTING_DESCRIPTION_CLASS}>{description}</div>}
      </div>
      <div className="flex items-center gap-2">
        <Tertiary className="text-sm text-white/85">{currentLabel}</Tertiary>
        <ChevronRight
          size={14}
          className={`transition-opacity ${focused ? 'text-white/85' : 'text-white/40'}`}
        />
      </div>
    </div>
  );
}

export default memo(SettingSelect);
