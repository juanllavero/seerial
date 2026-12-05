import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '@/shared/stores';
import {
  RECEIVER_FORMAT_NAMES,
  RECEIVER_FORMATS,
  type ReceiverFormat,
} from '@/shared/utils/receiver-formats';
import SettingCheckbox from '../controls/setting-checkbox';
import SettingSlider from '../controls/setting-slider';

function AudioSettings() {
  const { t } = useTranslation();
  const settings = useSettingsStore((s) => s.settings);
  const updateSetting = useSettingsStore((s) => s.updateSetting);

  const toggleFormat = (format: ReceiverFormat, supported: boolean) =>
    updateSetting(
      'receiverFormats',
      RECEIVER_FORMATS.filter((item) =>
        item === format ? supported : settings.receiverFormats.includes(item),
      ),
    );

  return (
    <div className="flex flex-col gap-1">
      <SettingCheckbox
        focusKey="settings-audio-normalizeMultichannel"
        label={t('normalizeMultichannel')}
        description={t('normalizeMultichannelDesc')}
        checked={settings.normalizeMultichannel}
        onChange={(v) => updateSetting('normalizeMultichannel', v)}
      />
      <SettingCheckbox
        focusKey="settings-audio-exclusiveAudio"
        label={t('exclusiveAudio')}
        description={t('exclusiveAudioDesc')}
        checked={settings.exclusiveAudio}
        onChange={(v) => updateSetting('exclusiveAudio', v)}
      />
      {RECEIVER_FORMATS.map((format) => (
        <SettingCheckbox
          key={format}
          focusKey={`settings-audio-receiver-${format}`}
          label={t('receiverSupports', { format: RECEIVER_FORMAT_NAMES[format] })}
          description={format === 'ac3' ? t('receiverSupportsDesc') : undefined}
          disabled={!settings.exclusiveAudio}
          checked={settings.exclusiveAudio && settings.receiverFormats.includes(format)}
          onChange={(v) => toggleFormat(format, v)}
        />
      ))}
      <SettingCheckbox
        focusKey="settings-audio-startDelayEnabled"
        label={t('audioStartDelay')}
        description={t('audioStartDelayDesc')}
        disabled={!settings.exclusiveAudio}
        checked={settings.exclusiveAudio && settings.audioStartDelayEnabled}
        onChange={(v) => updateSetting('audioStartDelayEnabled', v)}
      />
      <SettingSlider
        focusKey="settings-audio-startDelay"
        label={t('audioStartDelayDuration')}
        disabled={!settings.exclusiveAudio || !settings.audioStartDelayEnabled}
        value={settings.audioStartDelay}
        min={0.5}
        max={4}
        step={0.5}
        displayValue={`${settings.audioStartDelay} s`}
        onChange={(v) => updateSetting('audioStartDelay', v)}
      />
    </div>
  );
}

export default memo(AudioSettings);
