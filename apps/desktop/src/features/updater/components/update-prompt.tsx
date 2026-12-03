import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { INTRO_FINISHED_EVENT, isIntroFinished } from '@/features/home/components/logo-intro';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import { useAppUpdater } from '../hooks/use-app-updater';

function formatMB(bytes: number) {
  return (bytes / 1024 / 1024).toFixed(1);
}

/**
 * The search for updates is silent. If there is a new version, this asks the user about it once
 * the intro is over: update now (download, install, restart) or keep using the current one.
 */
function UpdatePrompt() {
  const { t } = useTranslation();
  const updater = useAppUpdater();
  const [introDone, setIntroDone] = useState(isIntroFinished);

  useEffect(() => {
    const onFinished = () => setIntroDone(true);
    window.addEventListener(INTRO_FINISHED_EVENT, onFinished);
    return () => window.removeEventListener(INTRO_FINISHED_EVENT, onFinished);
  }, []);

  const { phase, newVersion, currentVersion, downloaded, total, error } = updater;
  const open = introDone && phase !== 'idle';
  const busy = phase === 'downloading' || phase === 'installing' || phase === 'restarting';

  const percent = total ? Math.min(100, Math.round((downloaded / total) * 100)) : null;
  const versions = currentVersion ? `${currentVersion} → ${newVersion}` : `${newVersion}`;

  let description = t('updaterAvailableDescription', { versions });
  if (phase === 'downloading') {
    description =
      percent === null
        ? `${t('updaterDownloading')} ${formatMB(downloaded)} MB`
        : `${t('updaterDownloading')} ${percent}% (${formatMB(downloaded)} / ${formatMB(total ?? 0)} MB)`;
  } else if (phase === 'installing') {
    description = t('updaterInstalling');
  } else if (phase === 'restarting') {
    description = t('updaterRestarting');
  } else if (phase === 'error') {
    description = `${t('updaterError')}: ${error ?? ''}`;
  }

  return (
    <AppAlertDialog
      open={open}
      subtitle={t('updaterAvailableTitle')}
      title={newVersion ? `Seerial ${newVersion}` : undefined}
      description={description}
      primaryAction={{
        label: phase === 'error' ? t('updaterRetry') : t('updaterInstall'),
        onPress: updater.install,
        disabled: busy,
      }}
      secondaryAction={{
        label: t('updaterLater'),
        onPress: updater.dismiss,
        disabled: busy,
      }}
    />
  );
}

export default UpdatePrompt;
