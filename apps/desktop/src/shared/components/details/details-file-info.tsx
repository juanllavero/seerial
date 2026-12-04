import type { Video, VideoTrack } from '@seerial/domain';
import { useTranslation } from 'react-i18next';
import { Secondary } from '../text';
import Tertiary from '../text/tertiary';

/** The server stores it as "12345.67 kbps", or "0" when unknown. */
function formatBitrate(bitrate: string | undefined): string | undefined {
  const kbps = Number.parseFloat(bitrate ?? '');
  return kbps > 0 ? `${(kbps / 1000).toFixed(2)} Mbps` : undefined;
}

function getDynamicRange(track: VideoTrack): string {
  if (track.hasDolbyVision) return 'Dolby Vision';
  if (track.hasHdr10Plus) return 'HDR10+';
  return track.hdrFormat || 'SDR';
}

export function Field({ label, value }: { label: string; value: string | undefined }) {
  return (
    <div className="min-w-0">
      <Tertiary className="block" style={{ color: 'var(--text-secondary)' }}>
        {label}
      </Tertiary>
      <Tertiary className="block truncate" style={{ color: 'var(--text-primary)' }}>
        {value || '—'}
      </Tertiary>
    </div>
  );
}

function DetailsFileInfo({ video }: { video: Video }) {
  const { t } = useTranslation();
  const { mediaInfo } = video;
  const track = video.videoTracks?.[0];

  if (!mediaInfo) {
    return null;
  }

  const resolution =
    track?.codedWidth && track.codedHeight
      ? `${track.codedWidth} × ${track.codedHeight}`
      : undefined;
  const frameRate = Number.parseFloat(track?.framerate ?? '');
  const dynamicRange = track && getDynamicRange(track);

  return (
    <div className="flex w-full flex-col gap-[1dvh]">
      <Secondary style={{ color: 'var(--text-primary)' }}>{t('fileDetails')}</Secondary>
      <Field label={t('fileName')} value={mediaInfo.file} />
      <div className="grid grid-cols-4 gap-x-6 gap-y-[1dvh]">
        <Field label={t('fileSize')} value={mediaInfo.size} />
        <Field label={t('fileContainer')} value={mediaInfo.container} />
        <Field label={t('fileBitrate')} value={formatBitrate(mediaInfo.bitrate)} />
        <Field label={t('fileResolution')} value={resolution} />
        <Field label={t('fileVideoCodec')} value={track?.codec} />
        <Field label={t('fileDynamicRange')} value={dynamicRange} />
        <Field
          label={t('fileFrameRate')}
          value={frameRate > 0 ? `${Number(frameRate.toFixed(3))} fps` : undefined}
        />
        <Field label={t('fileAudioTracks')} value={video.audioTracks?.length.toString()} />
      </div>
    </div>
  );
}

export default DetailsFileInfo;
