import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo, useState } from 'react';
import { Tertiary } from '@/shared/components/text';
import { getSettingRowClass } from './setting-row-class';
import { useScrollIntoViewOnFocus } from './use-scroll-into-view-on-focus';

interface SettingSegmentsProps {
  focusKey: string;
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (value: string) => void;
}

/**
 * A choice between a few short options, seen in the row itself while it has the focus. As in the
 * sliders, Enter starts and ends the change, and left and right move it.
 */
function SettingSegments({ focusKey, label, value, options, onChange }: SettingSegmentsProps) {
  const [editing, setEditing] = useState(false);
  const currentIndex = options.findIndex((option) => option.value === value);

  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: () => setEditing((previous) => !previous),
    onArrowPress: (direction) => {
      if (direction !== 'left' && direction !== 'right') return true;
      if (!editing) {
        if (direction === 'left') return true;
        setEditing(true);
        return false;
      }
      const next = options[currentIndex + (direction === 'right' ? 1 : -1)];
      if (next) onChange(next.value);
      return false;
    },
  });
  useScrollIntoViewOnFocus(ref, focused);

  // Exit edit mode when focus is lost
  if (!focused && editing) {
    setEditing(false);
  }

  return (
    <div ref={ref} className={`flex flex-col ${getSettingRowClass(focused, editing)}`}>
      <div className="flex items-center justify-between gap-4">
        <Tertiary className="font-semibold text-white">{label}</Tertiary>
        <Tertiary className="text-white/85">{options[currentIndex]?.label ?? value}</Tertiary>
      </div>
      {focused && (
        <div className="mt-[1dvh] flex gap-[0.3dvh]">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              tabIndex={-1}
              onClick={() => onChange(option.value)}
              className={`h-[4.4dvh] flex-1 rounded-[0.9dvh] font-semibold text-[1.6dvh] ${
                option.value === value
                  ? 'bg-white text-neutral-900'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default memo(SettingSegments);
