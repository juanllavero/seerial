import { useServerStore } from '@seerial/stores';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AlertContent from './alert-content';

/** Seconds left until the next attempt of the reconnection (see startServerReconnection). */
function useSecondsUntil(time: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (time === null) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [time]);
  return time === null ? null : Math.max(0, Math.ceil((time - now) / 1000));
}

function NotAvailableServer() {
  const { t } = useTranslation();
  const nextReconnectAt = useServerStore((state) => state.nextReconnectAt);
  const seconds = useSecondsUntil(nextReconnectAt);

  return (
    <AlertContent title={t('serverError')} message={t('serverErrorMessage')}>
      <div className="text-muted-foreground mt-2 text-sm">
        {seconds ? t('serverReconnectIn', { seconds }) : t('serverReconnecting')}
      </div>
    </AlertContent>
  );
}

export default NotAvailableServer;
