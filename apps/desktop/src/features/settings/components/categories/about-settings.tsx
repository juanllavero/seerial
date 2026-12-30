import { useFocusable } from '@noriginmedia/norigin-spatial-navigation';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Tertiary } from '@/shared/components/text';
import { getSettingRowClass } from '../controls/setting-row-class';
import SettingsGroup from '../settings-group';

function getOSName(): string {
  const { platform } = navigator;
  if (platform.startsWith('Win')) return 'Windows';
  if (platform.startsWith('Mac')) return 'macOS';
  if (platform.startsWith('Linux')) return 'Linux';
  return platform;
}

// biome-ignore lint/correctness/noUndeclaredVariables: __APP_VERSION__ is injected at build time
const APP_VERSION = __APP_VERSION__;

function InfoCard({ focusKey, label, value }: { focusKey: string; label: string; value: string }) {
  const { ref, focused } = useFocusable({ focusKey });

  return (
    <div ref={ref} className={getSettingRowClass(focused)}>
      <Tertiary className="text-white/70">{label}</Tertiary>
      <p className="mt-1 text-lg font-medium text-white">{value}</p>
    </div>
  );
}

function AboutSettings() {
  const { t } = useTranslation();

  const osName = getOSName();
  const isDev = import.meta.env.DEV;
  const displayVersion = isDev ? `${APP_VERSION}-dev` : APP_VERSION;

  return (
    <SettingsGroup>
      <InfoCard
        focusKey="settings-about-appName"
        label={t('appName')}
        value={`Seerial HTPC (${osName})`}
      />
      <InfoCard
        focusKey="settings-about-version"
        label={t('clientVersion')}
        value={displayVersion}
      />
    </SettingsGroup>
  );
}

export default memo(AboutSettings);
