import { useGetVideoPlaybackInfo, useSetVideoTrackSelection } from '@seerial/api';
import {
  type AudioTrack,
  getAudioTrack,
  getSubtitleTrack,
  type PlayBackInfo,
  type SubtitleTrack,
  type Video,
} from '@seerial/domain';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
// Alias the import here to satisfy the linter
import { useLanguageName as getLanguageName } from '@/shared/localization/track-languages';
import FlexBox from '@/shared/ui/flex-box';
import Loading from '@/shared/ui/loading';
import SelectableWrapper from '@/shared/ui/selectable-wrapper';

const IMAGE_SUBTITLE_CODECS = ['HDMV_PGS_SUBTITLE', 'DVD_SUBTITLE'];

interface VideoTracksProps {
  video: Video | null;
  mutate: () => void;
}

function defaultSubtitleTrack(
  video: Video,
  subtitleTracks: SubtitleTrack[],
  config: NonNullable<PlayBackInfo['playBackConfig']>,
  appLanguage: string,
): SubtitleTrack | undefined {
  const track = getSubtitleTrack(
    config.preferSubLan,
    config.subsMode,
    { ...video, subtitleTracks },
    appLanguage,
    config.preferAudioLan,
  );
  return typeof track === 'string' ? undefined : (track ?? undefined);
}

function TrackRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <FlexBox gap={1} align="center" height={'2rem'}>
      <span style={{ color: 'lightgray', width: '6rem' }}>{label}</span>
      {children}
    </FlexBox>
  );
}

/** A selector, or just the name of the track when there are no options */
function TrackChoice({
  selected,
  options,
  onChange,
}: {
  selected: string;
  options: { key: string; value: string }[];
  onChange: (key: string) => void;
}) {
  if (options.length === 0) return <span className="font-semibold">{selected}</span>;
  return <SelectableWrapper value={selected} options={options} onValueChange={onChange} />;
}

function VideoTracks({ video, mutate }: VideoTracksProps) {
  const { t, i18n } = useTranslation();
  // Reads the tracks from the file and says which languages the library prefers
  const { data: playbackInfo, isLoading } = useGetVideoPlaybackInfo<PlayBackInfo>(video?.id ?? '', {
    enabled: Boolean(video?.id),
  });
  const { mutateAsync: saveSelection } = useSetVideoTrackSelection<
    unknown,
    { selectedAudioTrack?: number; selectedSubtitleTrack?: number }
  >(video?.id ?? '');

  // What was picked on this screen; until then, what the user had saved or the defaults
  const [pickedAudio, setPickedAudio] = useState<number | null>(null);
  const [pickedSubtitle, setPickedSubtitle] = useState<number | 'none' | null>(null);

  if (isLoading) return <Loading />;

  const config = playbackInfo?.playBackConfig;
  if (!video || !config) return null;

  const videoTracks = (playbackInfo.mediaInfoData?.videoTracks ?? video.videoTracks ?? []).filter(
    (track) => track.codec !== 'MJPEG',
  );
  const audioTracks = playbackInfo.mediaInfoData?.audioTracks ?? video.audioTracks ?? [];
  const subtitleTracks = playbackInfo.mediaInfoData?.subtitleTracks ?? video.subtitleTracks ?? [];

  const selectedAudio =
    pickedAudio === null
      ? getAudioTrack(config.preferAudioLan, video)
      : audioTracks.find((track) => track.id === pickedAudio);
  const selectedSubtitle =
    pickedSubtitle === null
      ? defaultSubtitleTrack(video, subtitleTracks, config, i18n.language)
      : subtitleTracks.find((track) => track.id === pickedSubtitle);

  const audioLabel = (track: AudioTrack) =>
    `${getLanguageName(track.languageTag, i18n.language)} ${track.displayTitle}`;
  const subtitleLabel = (track: SubtitleTrack) =>
    `${track.title ?? ''} ${track.displayTitle}`.trim();

  // The server takes the position of the track in the list, and -1 for no subtitles
  const save = async (selection: {
    selectedAudioTrack?: number;
    selectedSubtitleTrack?: number;
  }) => {
    await saveSelection(selection).catch(() => undefined);
    mutate();
  };

  const changeAudio = (key: string) => {
    const index = audioTracks.findIndex((track) => track.id === Number(key));
    if (index === -1) return;
    setPickedAudio(Number(key));
    void save({ selectedAudioTrack: index });
  };

  const changeSubtitle = (key: string) => {
    const index = subtitleTracks.findIndex((track) => track.id === Number(key));
    setPickedSubtitle(index === -1 ? 'none' : Number(key));
    void save({ selectedSubtitleTrack: index });
  };

  return (
    <FlexBox direction="column" gap={0.5} padding="0 0 0 1rem">
      {videoTracks[0] && (
        <TrackRow label={t('video')}>
          <span className="font-semibold">{videoTracks[0].displayTitle}</span>
        </TrackRow>
      )}
      <TrackRow label={t('audio')}>
        <TrackChoice
          selected={selectedAudio ? audioLabel(selectedAudio) : t('none')}
          // With a single audio track there is nothing to choose
          options={
            audioTracks.length > 1
              ? audioTracks.map((track) => ({ key: String(track.id), value: audioLabel(track) }))
              : []
          }
          onChange={changeAudio}
        />
      </TrackRow>
      <TrackRow label={t('subs')}>
        <TrackChoice
          selected={selectedSubtitle ? subtitleLabel(selectedSubtitle) : t('none')}
          options={
            subtitleTracks.length > 0
              ? [
                  { key: 'none', value: t('none') },
                  ...subtitleTracks
                    .filter((track) => !IMAGE_SUBTITLE_CODECS.includes(track.codec))
                    .map((track) => ({ key: String(track.id), value: subtitleLabel(track) })),
                ]
              : []
          }
          onChange={changeSubtitle}
        />
      </TrackRow>
    </FlexBox>
  );
}

export default VideoTracks;
