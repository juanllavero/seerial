import { Info, LayoutGrid, Monitor, Music, User } from 'lucide-react';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import SettingsIcon from '@/shared/components/icons/settings-icon';
import { NavigationButton } from '@/shared/components/navigation';
import type { SettingsCategory } from './settings-panel';

const CATEGORY_ICONS: Record<SettingsCategory, React.ReactNode> = {
  general: <SettingsIcon size="2.4dvh" />,
  appearance: <LayoutGrid className="size-[2.4dvh]!" />,
  audio: <Music className="size-[2.4dvh]!" />,
  video: <Monitor className="size-[2.4dvh]!" />,
  account: <User className="size-[2.4dvh]!" />,
  about: <Info className="size-[2.4dvh]!" />,
};

const CATEGORY_LABEL_KEYS: Record<SettingsCategory, string> = {
  general: 'general',
  appearance: 'appearance',
  audio: 'audio',
  video: 'video',
  account: 'accountSection',
  about: 'about',
};

interface SettingsCategoryListProps {
  categories: SettingsCategory[];
  activeCategory: SettingsCategory;
  onCategorySelect: (category: SettingsCategory) => void;
}

function SettingsCategoryList({
  categories,
  activeCategory,
  onCategorySelect,
}: SettingsCategoryListProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-[0.6dvh]">
      {categories.map((category) => (
        <NavigationButton
          key={category}
          customKey={`settings-category-${category}`}
          menuLook
          selected={activeCategory === category}
          onFocus={() => onCategorySelect(category)}
          onClick={() => onCategorySelect(category)}
          selectedBackgroundColor="rgba(255, 255, 255, 0.16)"
          className="h-[8.2dvh] w-full flex-col gap-[0.6dvh] rounded-[1.4dvh]"
        >
          {CATEGORY_ICONS[category]}
          <div className="font-semibold text-[1.5dvh]">{t(CATEGORY_LABEL_KEYS[category])}</div>
        </NavigationButton>
      ))}
    </div>
  );
}

export default memo(SettingsCategoryList);
