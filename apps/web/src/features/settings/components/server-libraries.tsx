import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import LabeledInputWrapper from '@/shared/forms/labeled-input-wrapper';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import FlexBox from '@/shared/ui/flex-box';
import { Input } from '@/shared/ui/input';
import SelectableWrapper from '@/shared/ui/selectable-wrapper';
import { useSettingsStore } from '../stores/settings-store';
import ContentWrapper from './utils/content-wrapper';

function ServerLibraries() {
  const { t } = useTranslation();
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [showMessage, setShowMessage] = useState(false);
  const { setServerSetting, serverSettings, setServerSettings } = useSettingsStore(
    (state) => ({
      setServerSetting: state.setServerSetting,
      serverSettings: state.serverSettings,
      setServerSettings: state.setServerSettings,
    }),
    shallow,
  );

  const scanOptions = [
    {
      key: 'daily',
      value: t('daily'),
    },
    {
      key: 'weekly',
      value: t('weekly'),
    },
    {
      key: 'monthly',
      value: t('monthly'),
    },
  ];

  // The smart scan is on by default, and daily
  const [smartScan, setSmartScan] = useState<boolean>(
    (serverSettings.smartScan as boolean | undefined) ?? true,
  );
  const [smartScanPeriod, setSmartScanPeriod] = useState<string>(
    scanOptions.find((option) => option.key === serverSettings.smartScanPeriod)?.key ??
      scanOptions[0].key,
  );
  const handleSmartScanChange = (checked: boolean) => {
    setSmartScan(checked);
    setIsDirty(true);
  };

  // Volume normalization of music is on by default; plain songs are brought to -24 LUFS
  const [normalizeMusicVolume, setNormalizeMusicVolume] = useState<boolean>(
    (serverSettings.normalizeMusicVolume as boolean | undefined) ?? true,
  );
  const [musicTargetLufs, setMusicTargetLufs] = useState<string>(
    String((serverSettings.musicTargetLufs as number | undefined) ?? -24),
  );
  const handleNormalizeChange = (checked: boolean) => {
    setNormalizeMusicVolume(checked);
    setIsDirty(true);
  };

  const handleTargetChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMusicTargetLufs(event.target.value);
    setIsDirty(true);
  };

  const handleSmartScanPeriodChange = (key: string) => {
    setSmartScanPeriod(key);
    setIsDirty(true);
  };

  const handleSave = () => {
    setServerSetting('smartScan', smartScan);
    setServerSetting('smartScanPeriod', smartScanPeriod);
    // Loudness of a song is around -5 to -30 LUFS; anything else is a typo
    const target = Math.min(-5, Math.max(-40, Number(musicTargetLufs) || -24));
    setServerSetting('normalizeMusicVolume', normalizeMusicVolume);
    setServerSetting('musicTargetLufs', target);
    setMusicTargetLufs(String(target));

    setServerSettings({
      ...serverSettings,
      smartScan: smartScan,
      smartScanPeriod: smartScanPeriod,
      normalizeMusicVolume,
      musicTargetLufs: target,
    });

    setIsDirty(false);

    setShowMessage(true);

    setTimeout(() => {
      setShowMessage(false);
    }, 2000);
  };

  return (
    <ContentWrapper group={t('server')} section={t('libraries')}>
      <LabeledInputWrapper direction="row" label={t('smartScan')} text={t('smartScanMessage')}>
        <Checkbox checked={smartScan} onCheckedChange={handleSmartScanChange} />
      </LabeledInputWrapper>

      {smartScan && (
        <LabeledInputWrapper direction="row" label={t('smartScanPeriod')}>
          <SelectableWrapper
            options={scanOptions}
            defaultValue={scanOptions.find((option) => option.key === smartScanPeriod)?.value}
            onValueChange={handleSmartScanPeriodChange}
          />
        </LabeledInputWrapper>
      )}

      <LabeledInputWrapper
        direction="row"
        label={t('normalizeMusicVolume')}
        text={t('normalizeMusicVolumeMessage')}
      >
        <Checkbox checked={normalizeMusicVolume} onCheckedChange={handleNormalizeChange} />
      </LabeledInputWrapper>

      {normalizeMusicVolume && (
        <LabeledInputWrapper label={t('musicTargetLufs')} text={t('musicTargetLufsMessage')}>
          <Input
            type="number"
            min={-40}
            max={-5}
            step={0.5}
            value={musicTargetLufs}
            onChange={handleTargetChange}
          />
        </LabeledInputWrapper>
      )}

      <FlexBox gap={1} justify="center" align="center">
        <Button disabled={!isDirty} onClick={handleSave}>
          {t('saveButton')}
        </Button>
        {showMessage && (
          <span className="text-muted-foreground text-sm">✔ {t('changesSaved')}</span>
        )}
      </FlexBox>
    </ContentWrapper>
  );
}

export default ServerLibraries;
