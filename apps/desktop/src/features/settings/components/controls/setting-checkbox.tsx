import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo } from 'react';
import { Tertiary } from '@/shared/components/text';
import { getSettingRowClass, SETTING_DESCRIPTION_CLASS } from './setting-row-class';
import { useScrollIntoViewOnFocus } from './use-scroll-into-view-on-focus';

interface SettingCheckboxProps {
  focusKey: string;
  label: string;
  description?: string;
  /** Shown dimmed and cannot be changed */
  disabled?: boolean;
  checked: boolean;
  onChange: (value: boolean) => void;
}

function SettingCheckbox({
  focusKey,
  label,
  description,
  disabled = false,
  checked,
  onChange,
}: SettingCheckboxProps) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: () => {
      if (!disabled) onChange(!checked);
    },
  });
  useScrollIntoViewOnFocus(ref, focused);

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      aria-disabled={disabled}
      className={`${disabled ? 'opacity-40' : ''} flex items-center gap-4 ${getSettingRowClass(focused)}`}
    >
      <div className="flex flex-1 flex-col gap-0.5">
        <Tertiary className="font-semibold text-white">{label}</Tertiary>
        {description && <div className={SETTING_DESCRIPTION_CLASS}>{description}</div>}
      </div>
      <div
        aria-hidden="true"
        className={`h-[2.8dvh] w-[5dvh] shrink-0 rounded-full p-[0.3dvh] transition-colors duration-150 ${
          checked ? 'bg-app-color' : 'bg-white/28'
        }`}
      >
        <div
          className={`size-[2.2dvh] rounded-full transition-transform duration-150 ${
            checked ? 'translate-x-full bg-neutral-900' : 'bg-white'
          }`}
        />
      </div>
    </button>
  );
}

export default memo(SettingCheckbox);
