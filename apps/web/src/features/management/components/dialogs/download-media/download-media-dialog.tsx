import { useTranslation } from 'react-i18next';
import { ModalWrapper } from '@/shared/ui/modal-wrapper';
import DownloadMediaSearch from './download-media-search';

export type ThemeMediaKind = 'video' | 'music';

/** Content the downloaded file is for: the server decides where it goes and how it is named */
export interface DownloadTarget {
  owner: 'movie' | 'series' | 'season';
  id: string;
}

interface DownloadMediaDialogProps {
  /** What is being searched; null when closed */
  type: ThemeMediaKind | null;
  target: DownloadTarget;
  /** Name of the content, the start of the search */
  searchName: string;
  close: () => void;
}

/** Search in YouTube of a background video or theme song, opened over the edit dialog */
function DownloadMediaDialog({ type, target, searchName, close }: DownloadMediaDialogProps) {
  const { t } = useTranslation();

  return (
    <ModalWrapper
      title={type ? `${t('downloadButton')}: ${t(type)}` : ''}
      tabs={[
        {
          title: t('generalButton'),
          content: type && (
            <DownloadMediaSearch
              key={`${type}-${target.id}`}
              type={type}
              target={target}
              searchName={searchName}
              onDownloaded={close}
            />
          ),
        },
      ]}
      isOpen={type !== null}
      close={close}
      hideButtons
    />
  );
}

export default DownloadMediaDialog;
