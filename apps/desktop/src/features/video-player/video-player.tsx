import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import type { Video } from '@seerial/domain';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ChapterList from '@/features/video-player/components/chapter-list';
import Controls from '@/features/video-player/components/controls/controls';
import VolumeIndicator from '@/features/video-player/components/controls/volume-slider';
import NextVideoCard from '@/features/video-player/components/next-video-card';
import SkipSegmentButton from '@/features/video-player/components/skip-segment-button';
import {
  useChapterThumbnails,
  usePlaybackPosition,
} from '@/features/video-player/hooks/use-chapter-thumbnails';
import { useMpvPlayer } from '@/features/video-player/hooks/use-mpv-player';
import type { NextVideo } from '@/features/video-player/hooks/use-next-video';
import { usePlaybackSegments } from '@/features/video-player/hooks/use-playback-segments';
import { usePlayerSettings } from '@/features/video-player/hooks/use-player-settings';
import type { TrackSelection } from '@/features/video-player/hooks/use-track-selection';
import {
  EMPTY_QUEUE,
  type QueueEntry,
  type VideoQueue,
} from '@/features/video-player/hooks/use-video-queue';
import { useVolumeIndicator } from '@/features/video-player/hooks/use-volume-indicator';
import { normalizeChapters } from '@/features/video-player/utils/chapters';
import { useVideoBehind } from '@/shared/components/glass/video-behind';
import Loading from '@/shared/components/loading';
import { NavigationContainer } from '@/shared/components/navigation';
import FlexBox from '@/shared/components/ui/flex-box';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { useLingering } from '@/shared/hooks/use-lingering';
import { usePlayerControlsVisibility } from '@/shared/hooks/use-player-controls-visibility';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { useIsWarmingUp } from '@/shared/utils/playback-delay';

const noop = () => {};

/** Time the controls take to fade in and out. */
const CONTROLS_FADE_MS = 300;

interface VideoPlayerProps {
  video: Video;
  /** What is known of a plain file, which the server has no playback info of. */
  fileInfo?: { subtitle?: string; info?: string };
  trackSelection: TrackSelection;
  onSeekCommitted?: (position: number) => void;
  nextVideo?: NextVideo | null;
  onPlayNext?: () => void;
  /** Without it (a loose file) there is nothing to go to */
  queue?: VideoQueue;
  onPlayPrevious?: () => void;
  onPlayQueueEntry?: (entry: QueueEntry) => void;
}

export default function VideoPlayer({
  video,
  fileInfo,
  trackSelection,
  onSeekCommitted,
  nextVideo,
  onPlayNext,
  queue = EMPTY_QUEUE,
  onPlayPrevious = noop,
  onPlayQueueEntry = noop,
}: VideoPlayerProps) {
  const [isTimelineFocused, setIsTimelineFocused] = useState(false);
  const [tracksPanelOpen, setTracksPanelOpen] = useState(false);
  const [chaptersExpanded, setChaptersExpanded] = useState(false);

  const { t } = useTranslation();
  const mpv = useMpvPlayer();
  useVideoBehind();
  const playerInputEnabled = !tracksPanelOpen;

  const { settings, updateSetting } = usePlayerSettings();
  const { volume, visible: volumeVisible } = useVolumeIndicator({
    enabled: playerInputEnabled,
  });

  // Always asked to the server, which reads them from the file: the stored list may be empty
  const chapterThumbnails = useChapterThumbnails(video.id);
  const chapters = normalizeChapters(chapterThumbnails ?? video.chapters ?? [], (number) =>
    t('chapterNumber', { number }),
  );
  const position = usePlaybackPosition(chapters.length > 0);

  // Handle back navigation with a pre-action to stop the video before navigating back
  useKeyboardBack({
    preAction: () => {
      void mpv.stop();
      void mpv.embedMpv();
    },
    enabled: playerInputEnabled,
  });

  const handleTogglePlayPause = useCallback(() => {
    void mpv.togglePlayPause();
  }, [mpv.togglePlayPause]);

  const handleResumeIfPaused = useCallback(() => {
    void mpv.play();
  }, [mpv.play]);

  // Intro, recap and credits from TheIntroDB; without them, what follows near the end
  const segments = usePlaybackSegments(video.id, !!nextVideo, onSeekCommitted);
  const skipKind = tracksPanelOpen ? null : segments.skipKind;
  const canPlayNext = !!nextVideo && !!onPlayNext && segments.showNextEpisode && !tracksPanelOpen;

  // Only called while the controls are hidden, which is when the button or the card are on screen
  const handleHiddenConfirm = useCallback(() => {
    if (skipKind) {
      segments.skip();
      return true;
    }
    if (!canPlayNext) return false;
    onPlayNext?.();
    return true;
  }, [skipKind, segments.skip, canPlayNext, onPlayNext]);

  const { mode, isVisible } = usePlayerControlsVisibility({
    isTimelineFocused,
    enabled: playerInputEnabled,
    onTogglePlayPause: handleTogglePlayPause,
    onResumeIfPaused: handleResumeIfPaused,
    onHiddenConfirm: handleHiddenConfirm,
  });

  // While they fade out the controls keep the layout they had: nothing moves until they are gone
  const isOnScreen = useLingering(isVisible, CONTROLS_FADE_MS);
  const [lastVisibleMode, setLastVisibleMode] = useState(mode);
  if (isVisible && mode !== lastVisibleMode) setLastVisibleMode(mode);
  const hasFullLayout = isOnScreen && (isVisible ? mode : lastVisibleMode) === 'full';

  const handlePlayNextFromControls = useCallback(() => onPlayNext?.(), [onPlayNext]);

  // Only over the bare video: the controls take the same space
  const showNextEpisode = canPlayNext && !isVisible;

  // Set initial focus on the timeline when controls become fully visible
  const isFull = mode === 'full';
  const isCompact = mode === 'compact';
  useEffect(() => {
    if (isFull || isCompact) {
      setFocus(NavigationFocusKeys.player.timeline);
    }
  }, [isFull, isCompact]);

  useEffect(() => {
    if (!isFull) {
      setChaptersExpanded(false);
    }
  }, [isFull]);

  const handleTimelineFocusChange = useCallback((focused: boolean) => {
    setIsTimelineFocused(focused);
  }, []);

  const handleTracksPanelChange = useCallback((open: boolean) => {
    setTracksPanelOpen(open);
  }, []);

  const handleChaptersExpand = useCallback(() => {
    setChaptersExpanded(true);
  }, []);

  const handleChaptersCollapse = useCallback(() => {
    setChaptersExpanded(false);
  }, []);

  const showChapters = chapters.length > 0 && hasFullLayout;
  const isWarmingUp = useIsWarmingUp();

  return (
    <NavigationContainer customFocusKey={NavigationFocusKeys.player.container}>
      {/* Over the picture and under the controls, while the receiver switches audio format */}
      {isWarmingUp && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-black">
          <Loading />
        </div>
      )}
      <VolumeIndicator volume={volume} visible={volumeVisible} />
      <SkipSegmentButton
        kind={skipKind}
        raised={isVisible}
        overChapters={showChapters}
        onSkip={segments.skip}
      />
      {!!nextVideo && !!onPlayNext && (
        <NextVideoCard next={nextVideo} visible={showNextEpisode} onPlay={onPlayNext} />
      )}
      <FlexBox
        className="absolute w-full h-full overflow-hidden"
        css={{
          backgroundColor: hasFullLayout ? 'rgba(0, 0, 0, 0.4)' : 'transparent',
          opacity: isVisible ? 1 : 0,
          pointerEvents: isVisible ? 'auto' : 'none',
          transition: `opacity ${CONTROLS_FADE_MS}ms ease, background-color ${CONTROLS_FADE_MS}ms ease`,
        }}
        width={'100%'}
        height={'100%'}
        justify="end"
        direction="column"
      >
        <FlexBox
          width={'100%'}
          padding="1rem"
          justify="center"
          align="center"
          css={{
            background:
              'linear-gradient(to top, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.8) 3%, rgba(0, 0, 0, 0.5) 50%, rgba(0, 0, 0, 0.3) 70%, rgba(0, 0, 0, 0) 100%)',
            visibility: isOnScreen ? 'visible' : 'hidden',
          }}
        >
          <Controls
            video={video}
            fileInfo={fileInfo}
            trackSelection={trackSelection}
            controlsMode={mode}
            hasFullLayout={hasFullLayout}
            queue={queue}
            onPlayPrevious={onPlayPrevious}
            onPlayNext={handlePlayNextFromControls}
            onPlayQueueEntry={onPlayQueueEntry}
            onSeekCommitted={onSeekCommitted}
            onTimelineFocusChange={handleTimelineFocusChange}
            onTracksPanelChange={handleTracksPanelChange}
            settings={settings}
            updateSetting={updateSetting}
          />
        </FlexBox>

        {showChapters && (
          <div
            className="w-full overflow-hidden transition-all duration-500 ease-in-out"
            style={{
              // Without the focus: the title and the top of the cards
              maxHeight: chaptersExpanded ? '32vh' : '9vh',
              background: 'rgba(0,0,0,0.95)',
            }}
          >
            <div className="pb-4">
              <ChapterList
                chapters={chapters}
                position={position}
                isExpanded={chaptersExpanded}
                onExpand={handleChaptersExpand}
                onCollapse={handleChaptersCollapse}
                onSeekCommitted={onSeekCommitted}
              />
            </div>
          </div>
        )}
      </FlexBox>
    </NavigationContainer>
  );
}
