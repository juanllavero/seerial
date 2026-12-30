import { AlertCircle, Download } from 'lucide-react';
import { memo } from 'react';
import InfoBadge from '@/shared/components/ui/info-badge';
import { useDownloadSummary } from '../use-download-summary';

/**
 * Download mark of the info row: the icon with the percentage while on its way, the icon alone once
 * on the device. Same box as the remaining time badge, so the row keeps its height.
 */
function DownloadBadge({ keys }: { keys: string[] }) {
  const summary = useDownloadSummary(keys);
  if (summary === null) return null;

  return (
    <InfoBadge>
      {summary === 'error' ? (
        <AlertCircle className="size-[1.7dvh]! shrink-0 text-red-400" />
      ) : (
        <Download className="size-[1.7dvh]! shrink-0" />
      )}
      {typeof summary === 'number' && <div>{summary}%</div>}
    </InfoBadge>
  );
}

export default memo(DownloadBadge);
