import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSettingsStore } from '@/shared/stores';
import {
  RECEIVER_FORMAT_NAMES,
  RECEIVER_FORMATS,
  type ReceiverFormat,
} from '@/shared/utils/receiver-formats';
import SettingCheckbox from '../controls/setting-checkbox';
import SettingSelect from '../controls/setting-select';
import SettingSlider from '../controls/setting-slider';
import SettingsGroup from '../settings-group';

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
    <SettingsGroup>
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
        max={6}
        step={0.05}
        displayValue={`${settings.audioStartDelay} s`}
        onChange={(v) => updateSetting('audioStartDelay', v)}
      />
      <SettingSlider
        focusKey="settings-audio-musicStartDelay"
        label={t('musicStartDelayDuration')}
        disabled={!settings.exclusiveAudio || !settings.audioStartDelayEnabled}
        value={settings.musicStartDelay}
        min={0.5}
        max={6}
        step={0.05}
        displayValue={`${settings.musicStartDelay} s`}
        onChange={(v) => updateSetting('musicStartDelay', v)}
      />
      <SettingCheckbox
        focusKey="settings-audio-musicWaitPaused"
        label={t('musicWaitPaused')}
        description={t('musicWaitPausedDesc')}
        disabled={!settings.exclusiveAudio || !settings.audioStartDelayEnabled}
        checked={
          settings.exclusiveAudio && settings.audioStartDelayEnabled && settings.musicWaitPaused
        }
        onChange={(v) => updateSetting('musicWaitPaused', v)}
      />
      <SettingSlider
        focusKey="settings-audio-musicPcmStartDelay"
        label={t('musicPcmStartDelayDuration')}
        disabled={
          !settings.exclusiveAudio || !settings.audioStartDelayEnabled || !settings.musicWaitPaused
        }
        value={settings.musicPcmStartDelay}
        min={0.5}
        max={8}
        step={0.05}
        displayValue={`${settings.musicPcmStartDelay} s`}
        onChange={(v) => updateSetting('musicPcmStartDelay', v)}
      />
      <SettingSelect
        focusKey="settings-audio-musicSampleRate"
        label={t('musicSampleRate')}
        description={t('musicSampleRateDesc')}
        value={String(settings.musicSampleRate)}
        options={[
          { label: t('musicSampleRateOriginal'), value: '0' },
          { label: '44.1 kHz', value: '44100' },
          { label: '48 kHz', value: '48000' },
          { label: '96 kHz', value: '96000' },
        ]}
        onChange={(v) => updateSetting('musicSampleRate', Number(v))}
      />
    </SettingsGroup>
  );
}

export default memo(AudioSettings);
