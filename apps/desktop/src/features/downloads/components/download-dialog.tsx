import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { apiClient, unwrapApiPayload } from '@seerial/api';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import { downloadsFolder } from '../catalog';
import { reportDownloadError, useDownloadDialogStore } from '../dialog-store';
import { formatBytes, getDiskSpace } from '../format';
import { processQueue } from '../queue';
import type { DownloadQuality } from '../types';

interface Option {
  quality: DownloadQuality;
  size: number;
}

const QUALITY_LABELS: Record<DownloadQuality, string> = {
  original: 'qualityOriginal',
  '2160p': '4K',
  '1080p': '1080p',
  '720p': '720p',
};

/** Quality choice and errors of the downloads, over any screen. */
function DownloadDialog() {
  const { t } = useTranslation();
  const request = useDownloadDialogStore((state) => state.request);
  const error = useDownloadDialogStore((state) => state.error);
  const [options, setOptions] = useState<Option[] | null>(null);
  const [free, setFree] = useState<number>();

  useEffect(() => {
    setOptions(null);
    if (!request) return;
    let cancelled = false;
    // Sizes of a few videos, extended to all of them: asking for a whole series takes too long
    const sample = request.videoIds.slice(0, 3);

    void (async () => {
      try {
        const results = await Promise.all(
          sample.map(async (id) => {
            const response = await apiClient.get(`/offline/videos/${id}/options`, {
              seerialRemote: true,
            });
            return unwrapApiPayload<Option[]>(response.data);
          }),
        );
        const space = await getDiskSpace(downloadsFolder()).catch(() => undefined);
        if (cancelled) return;
        setFree(space?.free);
        setOptions(
          results[0].map(({ quality }) => {
            const sizes = results.map(
              (list) => list.find((item) => item.quality === quality)?.size ?? list[0].size,
            );
            const average = sizes.reduce((sum, size) => sum + size, 0) / sizes.length;
            return { quality, size: average * request.videoIds.length };
          }),
        );
      } catch (reason) {
        if (cancelled) return;
        useDownloadDialogStore.setState({ request: null });
        reportDownloadError(reason);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [request]);

  const close = () => useDownloadDialogStore.setState({ request: null });

  // What had the focus when an error showed up gets it back
  const focusBeforeError = useRef<string | null>(null);
  if (error && focusBeforeError.current === null) focusBeforeError.current = getCurrentFocusKey();
  const closeError = () => {
    useDownloadDialogStore.setState({ error: null });
    const focusKey = focusBeforeError.current;
    focusBeforeError.current = null;
    if (focusKey) setTimeout(() => setFocus(focusKey), 50);
  };

  const approximate = (request?.videoIds.length ?? 0) > 1;

  return (
    <>
      {!!request && !!options && (
        <CardContextMenu
          previousFocusKey={request.focusKey}
          title={
            free === undefined
              ? request.title
              : `${request.title} · ${t('freeSpace', { size: formatBytes(free) })}`
          }
          onClose={close}
          items={options.map((option) => {
            const label = QUALITY_LABELS[option.quality];
            const name = option.quality === 'original' ? t(label) : label;
            const estimated = approximate || option.quality !== 'original';
            return {
              label: `${name} (${estimated ? '≈ ' : ''}${formatBytes(option.size)})`,
              action: () => {
                request
                  .start(option.quality)
                  .then(() => processQueue())
                  .catch(reportDownloadError);
              },
            };
          })}
        />
      )}
      <AppAlertDialog
        open={!!error}
        title={t('download')}
        description={error ? t(error) : ''}
        primaryAction={{
          label: 'OK',
          onPress: closeError,
        }}
      />
    </>
  );
}

export default DownloadDialog;
