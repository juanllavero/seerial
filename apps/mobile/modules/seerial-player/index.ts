import { NativeModule, requireNativeModule, requireNativeView } from 'expo';
import type { ColorValue, ViewProps } from 'react-native';

export type PlaybackState = 'idle' | 'loading' | 'buffering' | 'playing' | 'paused' | 'error';

export type RepeatMode = 'off' | 'all' | 'one';

export interface NativeQueueTrack {
  /** Unique in the queue */
  key: string;
  /** Song id on the server */
  id: string;
  title: string;
  artist: string;
  album?: string;
  artworkUrl?: string;
  durationMs: number;
  localPath?: string;
  /** API path (POST) that returns the stream; defaults to the library song one */
  streamPath?: string;
}

export interface PlayerConfiguration {
  /** API base, e.g. http://192.168.1.10:34200/api */
  baseUrl: string;
  token: string;
  preferAtmos: boolean;
}

export interface StreamInfo {
  isAtmos: boolean;
  isLossless: boolean;
  codec: string;
  mode: 'passthrough' | 'remux' | 'transcode';
  channels: number;
}

export interface PositionSnapshot {
  positionMs: number;
  durationMs: number;
  rate: number;
  /** ms since epoch when the position was read */
  timestamp: number;
}

export interface AudioRoute {
  name: string;
  type: string;
  isSpatialAudioEnabled: boolean;
  maxChannels: number;
}

type SeerialPlayerEvents = {
  onStateChange: (event: { state: PlaybackState }) => void;
  onTrackChange: (event: { index: number; key: string | null; stream: StreamInfo | null }) => void;
  onProgress: (event: { positionMs: number; durationMs: number }) => void;
  onQueueEnd: () => void;
  onError: (event: { key: string | null; message: string }) => void;
  onRouteChange: (event: AudioRoute) => void;
};

declare class SeerialPlayerModule extends NativeModule<SeerialPlayerEvents> {
  configure(configuration: PlayerConfiguration): void;
  setQueue(
    tracks: NativeQueueTrack[],
    startIndex: number,
    positionMs: number,
    autoplay: boolean,
  ): Promise<void>;
  updateQueue(tracks: NativeQueueTrack[], currentKey: string): Promise<void>;
  play(): Promise<void>;
  pause(): Promise<void>;
  togglePlayback(): Promise<void>;
  seekTo(positionMs: number): Promise<void>;
  skipToNext(): Promise<void>;
  skipToPrevious(): Promise<void>;
  skipTo(index: number): Promise<void>;
  setRepeatMode(mode: RepeatMode): Promise<void>;
  stop(): Promise<void>;
  getPosition(): PositionSnapshot;
  getAudioRoute(): AudioRoute;
}

export const SeerialPlayer = requireNativeModule<SeerialPlayerModule>('SeerialPlayer');

/** Current position extrapolated from the last snapshot (cheap enough to call every frame) */
export function getLivePositionMs(): number {
  const snapshot = SeerialPlayer.getPosition();
  if (!snapshot.rate) return snapshot.positionMs;
  return snapshot.positionMs + (Date.now() - snapshot.timestamp) * snapshot.rate;
}

export interface RoutePickerProps extends ViewProps {
  tintColor?: string;
  activeTintColor?: string;
}

/** System AirPlay / audio output button */
export const RoutePickerView = requireNativeView<RoutePickerProps>('SeerialPlayer');

/** Looping muted video that leaves the audio session and the lock screen player alone */
export const LoopingVideoView = requireNativeView<
  ViewProps & { source: { uri: string; headers?: Record<string, string> } }
>('SeerialArtwork');

/**
 * Radial gradients from the four corners over a base color, fading in when the colors change. It
 * draws behind its siblings even when rendered after them.
 */
export const BackdropView = requireNativeView<
  ViewProps & { colors: ColorValue[]; baseColor: ColorValue }
>('SeerialBackdrop');

/** Gaussian blur of its children (radius in points) */
export const TextBlurView = requireNativeView<ViewProps & { radius: number }>('SeerialTextBlur');

/** Container whose bottom `fadeHeight` points fade to transparent */
export const FadeEdgeView = requireNativeView<ViewProps & { fadeHeight: number }>(
  'SeerialFadeEdge',
);

/** System volume slider (follows the volume buttons) */
export const VolumeSlider = requireNativeView<ViewProps>('SeerialVolume');
