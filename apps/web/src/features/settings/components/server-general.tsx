import { API, api } from '@seerial/api';
import { useWebSocketStore } from '@seerial/stores';
import { AlertCircle, Check, CloudDownload, Loader2, Sparkles } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import LabeledInputWrapper from '@/shared/forms/labeled-input-wrapper';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import FlexBox from '@/shared/ui/flex-box';
import { useSettingsStore } from '../stores/settings-store';
import ContentWrapper from './utils/content-wrapper';

function ServerGeneral({ isLoaded }: { isLoaded: boolean }) {
  const { t } = useTranslation();
  const { setServerSetting, serverSettings, setServerSettings } = useSettingsStore(
    (state) => ({
      setServerSetting: state.setServerSetting,
      serverSettings: state.serverSettings,
      setServerSettings: state.setServerSettings,
    }),
    shallow,
  );
  const [isDirty, setIsDirty] = React.useState(false);
  const [showMessage, setShowMessage] = useState(false);

  const [autoUpdate, setAutoUpdate] = useState<boolean>(
    (serverSettings['automaticUpdates'] as boolean) ?? false,
  );

  const handleSave = () => {
    setServerSetting('automaticUpdates', autoUpdate);

    setServerSettings({
      ...serverSettings,
      automaticUpdates: autoUpdate,
    });

    setIsDirty(false);

    setShowMessage(true);

    setTimeout(() => {
      setShowMessage(false);
    }, 2000);
  };

  const handleAutoUpdateChange = (checked: boolean) => {
    setAutoUpdate(checked);
    setIsDirty(true);
  };

  return (
    <ContentWrapper group={t('server')} section={t('generalButton')}>
      <ServerVersion />

      <LabeledInputWrapper direction="row" label={t('autoUpdate')} text={t('autoUpdateMessage')}>
        <Checkbox
          checked={autoUpdate}
          disabled={!isLoaded}
          onCheckedChange={handleAutoUpdateChange}
        />
      </LabeledInputWrapper>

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

/** Version of the server and state of its self-update (see AppUpdaterService). */
function ServerVersion() {
  const { t } = useTranslation();
  const { update, wsConnected, loadServerUpdate } = useWebSocketStore(
    (state) => ({
      update: state.serverUpdate,
      wsConnected: state.wsConnected,
      loadServerUpdate: state.loadServerUpdate,
    }),
    shallow,
  );
  const [requestFailed, setRequestFailed] = useState(false);

  // Later changes arrive through the websocket
  useEffect(() => {
    if (wsConnected) void loadServerUpdate();
  }, [wsConnected, loadServerUpdate]);

  const searchUpdates = async () => {
    setRequestFailed(false);
    try {
      await api.post(API.updates.check);
    } catch {
      setRequestFailed(true);
    }
  };

  const state = update?.state;
  const busy = state === 'checking' || state === 'downloading' || state === 'installing';

  return (
    <FlexBox wrap="wrap" gap={2} align="center">
      <span>
        {t('version')}{' '}
        <span className="font-semibold tabular-nums">{update?.currentVersion ?? '-'}</span>
      </span>
      {state !== 'unsupported' && (
        <Button variant={'secondary'} onClick={searchUpdates} disabled={!update || busy}>
          <CloudDownload className="mr-3" />
          {t('searchUpdates')}
        </Button>
      )}
      <UpdateState update={update} failed={requestFailed} />
    </FlexBox>
  );
}

function UpdateState({
  update,
  failed,
}: {
  update: ReturnType<typeof useWebSocketStore.getState>['serverUpdate'];
  failed: boolean;
}) {
  const { t } = useTranslation();
  if (!update) return null;

  if (failed || update.state === 'error') {
    return (
      <FlexBox gap={0.5} className="text-destructive">
        <AlertCircle />
        <span>{t('updateCheckFailed')}</span>
      </FlexBox>
    );
  }

  switch (update.state) {
    case 'unsupported':
      return <span className="text-muted-foreground text-sm">{t('updateUnsupported')}</span>;
    case 'checking':
    case 'downloading':
    case 'installing':
      return (
        <FlexBox gap={0.5}>
          <Loader2 className="animate-spin" />
          <span className="tabular-nums">
            {update.state === 'checking'
              ? t('searching')
              : t('updateDownloading', {
                  version: update.version ?? '',
                  progress: update.progress ?? 0,
                })}
          </span>
        </FlexBox>
      );
    case 'ready':
      return (
        <FlexBox gap={0.5}>
          <Sparkles />
          <span>{t('updateReadyHint', { version: update.version ?? '' })}</span>
        </FlexBox>
      );
    default:
      return (
        <FlexBox gap={0.5}>
          <Check />
          <span>{t('updated')}</span>
        </FlexBox>
      );
  }
}

export default ServerGeneral;
