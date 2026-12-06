import { AlertCircle, Download } from 'lucide-react';
import { memo } from 'react';
import FlexBox from '@/shared/components/ui/flex-box';
import { useDownloadSummary } from '../use-download-summary';

/**
 * Download mark of the info row: the icon with the percentage while on its way, the icon alone once
 * on the device. Same box as the remaining time badge, so the row keeps its height.
 */
function DownloadBadge({ keys }: { keys: string[] }) {
  const summary = useDownloadSummary(keys);
  if (summary === null) return null;

  return (
    <FlexBox
      justify="center"
      align="center"
      className="flex-row bg-black/30 rounded-2xl"
      padding="0.3rem 0.8rem"
      gap={0.8}
    >
      {summary === 'error' ? (
        <AlertCircle size={20} className="shrink-0 text-red-400" />
      ) : (
        <Download size={20} className="shrink-0" />
      )}
      {typeof summary === 'number' && (
        <span className="text-[1.4vh] font-semibold opacity-90">{summary}%</span>
      )}
    </FlexBox>
  );
}

export default memo(DownloadBadge);
