import { memo } from 'react';
import { NavigationButton } from '@/shared/components/navigation';

interface SettingRowProps {
  focusKey: string;
  label: string;
  value: string;
  description?: string;
  onArrowPress?: (direction: string) => boolean | undefined;
  onClick?: () => void;
}

function SettingRow({
  focusKey,
  label,
  value,
  description,
  onArrowPress,
  onClick,
}: SettingRowProps) {
  return (
    <NavigationButton
      customKey={focusKey}
      className="mb-1 h-auto w-full justify-between rounded-xl border border-white/5 bg-white/5 px-5 py-4 text-left text-sm text-white transition-colors hover:text-black"
      onArrowPress={onArrowPress}
      onClick={onClick}
    >
      {/* divs: a global rule colours every span, which would not follow the focus colour */}
      <div className="flex w-full items-center justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <div className="text-sm font-medium">{label}</div>
          {description && <div className="text-xs text-white/40">{description}</div>}
        </div>
        <div className="shrink-0 text-white/60">{value}</div>
      </div>
    </NavigationButton>
  );
}

export default memo(SettingRow);
