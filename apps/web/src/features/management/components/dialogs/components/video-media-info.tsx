import { useGetVideo, useUpdateVideoMediaInfo } from '@seerial/api';
import type { AudioTrack, SubtitleTrack, Video, VideoTrack } from '@seerial/domain';
import { t } from 'i18next';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Loading from '@/shared/ui/loading';

interface VideoMediaInfoProps {
  videoId: string;
}

type Field = [label: string, value: string | number | undefined];

const videoFields = (track: VideoTrack): Field[] => [
  [t('miCodec'), track.codec],
  [t('miCodecExtended'), track.codecExt],
  [t('bitrate'), track.bitrate],
  [t('miFrameRate'), track.framerate],
  [t('miCodedHeight'), track.codedHeight],
  [t('miCodedWidth'), track.codedWidth],
  [t('miChromaLocation'), track.chromaLocation],
  [t('miColorSpace'), track.colorSpace],
  [t('miAspectRatio'), track.aspectRatio],
  [t('miProfile'), track.profile],
  [t('miRefFrames'), track.refFrames],
  [t('miColorRange'), track.colorRange],
  [t('miDisplayTitle'), track.displayTitle],
];

const audioFields = (track: AudioTrack): Field[] => [
  [t('miCodec'), track.codec],
  [t('miCodecExtended'), track.codecExt],
  [t('miChannels'), track.channels],
  [t('miChannelLayout'), track.channelLayout],
  [t('bitrate'), track.bitrate],
  [t('languageText'), track.language],
  [t('miLanguageTag'), track.languageTag],
  [t('miBitDepth'), track.bitDepth],
  [t('miProfile'), track.profile],
  [t('miSamplingRate'), track.samplingRate],
  [t('miDisplayTitle'), track.displayTitle],
];

const subtitleFields = (track: SubtitleTrack): Field[] => [
  [t('miCodec'), track.codec],
  [t('miCodecExtended'), track.codecExt],
  [t('languageText'), track.language],
  [t('miLanguageTag'), track.languageTag],
  [t('title'), track.title],
  [t('miDisplayTitle'), track.displayTitle],
];

function Section({ title, fields }: { title: string; fields: Field[] }) {
  return (
    <section>
      <h3 className="mb-1 text-lg font-semibold">{title}</h3>
      {fields
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="break-all">
            <span className="mr-2 text-neutral-300">{label}</span>
            <span className="font-semibold">{value}</span>
          </div>
        ))}
    </section>
  );
}

/**
 * Metadata of a video file. What is stored is shown at once, while the server reads the file again
 * in case it has changed.
 */
function VideoMediaInfo({ videoId }: VideoMediaInfoProps) {
  const { t } = useTranslation();
  const { data: video, isLoading, refetch } = useGetVideo<Video>(videoId);
  const { mutateAsync: analyze } = useUpdateVideoMediaInfo(videoId);
  const [analysis, setAnalysis] = useState<{ videoId: string; failed: boolean } | null>(null);

  useEffect(() => {
    let isActive = true;

    const run = async () => {
      const failed = await analyze().then(
        () => false,
        () => true,
      );
      if (!failed) await refetch();
      if (isActive) setAnalysis({ videoId, failed });
    };
    void run();

    return () => {
      isActive = false;
    };
  }, [videoId, analyze, refetch]);

  const analyzed = analysis?.videoId === videoId ? analysis : null;
  const info = video?.mediaInfo;

  if (!info?.file) {
    if (isLoading || !analyzed) return <Loading />;
    return <p className="p-4">{t('mediaInfoError')}</p>;
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {analyzed?.failed && <p className="text-amber-400">{t('mediaInfoOutdated')}</p>}
      <Section
        title={t('mediaInfo')}
        fields={[
          [t('duration'), info.duration],
          [t('file'), info.file],
          [t('miLocation'), info.location],
          [t('bitrate'), info.bitrate],
          [t('size'), info.size],
          [t('miContainer'), info.container],
        ]}
      />
      {video?.videoTracks?.map((track) => (
        <Section key={`video-${track.id}`} title={t('video')} fields={videoFields(track)} />
      ))}
      {video?.audioTracks?.map((track) => (
        <Section key={`audio-${track.id}`} title={t('audio')} fields={audioFields(track)} />
      ))}
      {video?.subtitleTracks?.map((track) => (
        <Section key={`subtitle-${track.id}`} title={t('subs')} fields={subtitleFields(track)} />
      ))}
    </div>
  );
}

export default VideoMediaInfo;
