import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { type CardRoundness, useSettingsStore } from '@/shared/stores';
import { CARD_SPACING_BASE } from '@/shared/stores/settings.store';
import SettingCheckbox from '../controls/setting-checkbox';
import SettingSelect from '../controls/setting-select';
import SettingSlider from '../controls/setting-slider';
import SettingsGroup from '../settings-group';

const CARD_ROUNDNESS_KEYS: Record<CardRoundness, string> = {
  'rounded-none': 'cardRoundnessNone',
  'rounded-sm': 'cardRoundnessSmall',
  'rounded-md': 'cardRoundnessMedium',
  'rounded-lg': 'cardRoundnessBig',
  'rounded-xl': 'cardRoundnessLarge',
  'rounded-2xl': 'cardRoundnessVeryLarge',
  'rounded-3xl': 'cardRoundnessExtraLarge',
};

function AppearanceSettings() {
  const { t } = useTranslation();
  const settings = useSettingsStore((s) => s.settings);
  const updateSetting = useSettingsStore((s) => s.updateSetting);

  const roundnessOptions = Object.entries(CARD_ROUNDNESS_KEYS).map(([value, key]) => ({
    label: t(key),
    value,
  }));

  return (
    <SettingsGroup>
      <SettingCheckbox
        focusKey="settings-appearance-watchedIndicator"
        label={t('watchedIndicator')}
        checked={settings.watchedIndicator}
        onChange={(v) => updateSetting('watchedIndicator', v)}
      />
      <SettingSlider
        focusKey="settings-appearance-cardsPerRow"
        label={t('cardsPerRow')}
        value={settings.cardsPerRow}
        min={4}
        max={20}
        onChange={(v) => updateSetting('cardsPerRow', v)}
      />
      <SettingSlider
        focusKey="settings-appearance-cardSpacing"
        label={t('cardSpacing')}
        value={settings.cardSpacing}
        min={0.25}
        max={3}
        step={0.25}
        // As a percentage: the unit means nothing to the user
        displayValue={`${Math.round((settings.cardSpacing / CARD_SPACING_BASE) * 100)} %`}
        onChange={(v) => updateSetting('cardSpacing', v)}
      />
      <SettingSelect
        focusKey="settings-appearance-cardRoundness"
        label={t('cardRoundness')}
        value={settings.cardRoundness}
        options={roundnessOptions}
        onChange={(v) => updateSetting('cardRoundness', v as CardRoundness)}
      />
      <SettingCheckbox
        focusKey="settings-appearance-cardOutline"
        label={t('cardOutline')}
        checked={settings.cardOutline}
        onChange={(v) => updateSetting('cardOutline', v)}
      />
      <SettingCheckbox
        focusKey="settings-appearance-attachedBadges"
        label={t('attachedBadges')}
        checked={settings.attachedBadges}
        onChange={(v) => updateSetting('attachedBadges', v)}
      />
    </SettingsGroup>
  );
}

export default memo(AppearanceSettings);
