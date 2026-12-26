import { useServerStore } from '@seerial/stores';
import { RotateCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import Spinner from '../tv/spinner';
import TvButton from '../tv/tv-button';

export const RECONNECT_FOCUS_KEY = 'login-reconnect-retry';

/** Seconds left until `time`, refreshed while it is on screen. */
function useSecondsUntil(time: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (time === null) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [time]);
  if (time === null) return null;
  return Math.max(0, Math.ceil((time - now) / 1000));
}

/**
 * The session is still there, only the server does not answer: says so, and when the next attempt
 * is made. When it answers the app goes back in by itself.
 */
function ReconnectBanner({ serverName }: { serverName: string }) {
  const { t } = useTranslation();
  const { nextReconnectAt, recheckServer } = useServerStore(
    (state) => ({ nextReconnectAt: state.nextReconnectAt, recheckServer: state.recheckServer }),
    shallow,
  );
  const seconds = useSecondsUntil(nextReconnectAt);
  const [retrying, setRetrying] = useState(false);
  const checking = retrying || seconds === null || seconds === 0;

  const retry = () => {
    setRetrying(true);
    void recheckServer().finally(() => setRetrying(false));
  };

  return (
    <div className="flex w-full max-w-[120dvh] items-center gap-[2.4dvh] rounded-[2.6dvh] bg-amber-400/[0.08] px-[2.8dvh] py-[2.2dvh] ring-1 ring-amber-300/25">
      <div className="flex size-[6.4dvh] shrink-0 items-center justify-center rounded-full bg-amber-300/15 text-amber-200">
        <WifiOff size="3dvh" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[2.3dvh] font-semibold text-white">
          {t('loginReconnectTitle', { server: serverName })}
        </div>
        <div className="mt-[0.4dvh] flex items-center gap-[1dvh] text-[1.8dvh] text-white/60">
          {checking ? <Spinner size="1.8dvh" /> : null}
          <div>
            {checking ? t('loginReconnecting') : t('loginReconnectIn', { seconds })}
            {' · '}
            {t('loginReconnectHint')}
          </div>
        </div>
      </div>
      <TvButton
        focusKey={RECONNECT_FOCUS_KEY}
        label={t('loginRetryNow')}
        icon={<RotateCw size="2.4dvh" className="shrink-0" />}
        disabled={retrying}
        onPress={retry}
      />
    </div>
  );
}

export default ReconnectBanner;
