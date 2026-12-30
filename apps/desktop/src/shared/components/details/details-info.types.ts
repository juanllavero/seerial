import type { CastData, DetailsData, MediaFormatBadge, Video } from '@seerial/domain';

export interface DetailsCredit {
  labelKey: 'directedBy' | 'writtenBy' | 'musicBy' | 'studios' | 'createdBy';
  names: string[] | undefined;
}

interface DetailsInfoDisplayOptions {
  isWatched?: boolean;
  hideThumbnails?: boolean;
  hideButtons?: boolean;
  /** The page puts the row of buttons and tracks somewhere else. */
  hideActionRow?: boolean;
  logoHeight?: string;
  logoMaxHeight?: string;
  /** The background video is on screen: the info makes room for it. */
  isVideoPlaying?: boolean;
  /** Bar with the time left, under the description. */
  showProgressLine?: boolean;
  descriptionMaxWidth?: string;
  /** Nothing is below the action buttons: going down from them opens the related content. */
  opensRelatedOnDown?: boolean;
}

interface DetailsInfoBehaviorOptions {
  enableKeyboardBack?: boolean;
  disableInitialFocus?: boolean;
}

export interface DetailsInfoProps {
  details: DetailsData | undefined;
  customDescription?: string;
  subtitle?: string;
  infoItems?: string[];
  durationInfo?: number;
  timeWatchedInfo?: number;
  handlePlay?: () => void;
  /** Text of the play button, instead of "Play" or "Continue". */
  playLabel?: string;
  handlePlayFromStart?: () => void;
  handleMoreOptions?: () => void;
  handleMarkWatched?: () => void;
  handleToggleHideThumbnails?: () => void;
  videoInfo?: string;
  /** Downloads of what is shown: their icon goes in the info row */
  downloadKeys?: string[];
  /** Format badges (HDR, DTS-HD, Dolby Atmos) shown in the info row under the title. */
  mediaFormatBadges?: MediaFormatBadge[];
  audioInfo?: string;
  subtitleInfo?: string;
  displayOptions?: DetailsInfoDisplayOptions;
  behaviorOptions?: DetailsInfoBehaviorOptions;
  cast?: CastData[];
  isExpandedImageLandscape?: boolean;
  expandedImageSrc?: string;
  expandedTitle?: string;
  /** File whose details are shown below the expanded description. */
  video?: Video;
  /** Shown between the expanded description and the file details. */
  credits?: DetailsCredit[];
  onDescriptionExpandedChange?: (expanded: boolean) => void;
  /** For screens that show the whole description themselves. */
  onDescriptionClick?: () => void;
  /** Opens the expanded information (even without description) each time this number changes. */
  moreInfoRequest?: number;
}
