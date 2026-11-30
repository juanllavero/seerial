import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { ArtworkImage } from '@/shared/components/artwork-image';
import { animatedArtworkSource } from '@/shared/images/artwork';

interface AnimatedArtworkProps {
  /** Album folder on the server; null shows the still cover */
  folder: string | null;
  coverSrc: string | null | undefined;
  size: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Animated album cover (looping, muted video), with the still cover while it loads or when the
 * album has none. The video never takes the audio session nor the Now Playing info.
 */
export function AnimatedArtwork({
  folder,
  coverSrc,
  size,
  radius = 12,
  style,
}: AnimatedArtworkProps) {
  const source = folder ? animatedArtworkSource(folder) : null;
  const [ready, setReady] = useState(false);

  const videoPlayer = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.audioMixingMode = 'mixWithOthers';
    instance.showNowPlayingNotification = false;
    instance.staysActiveInBackground = false;
    instance.allowsExternalPlayback = false;
    instance.play();
  });

  useEffect(() => {
    setReady(false);
    const subscription = videoPlayer.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') setReady(true);
    });
    return () => subscription.remove();
  }, [videoPlayer]);

  return (
    <View style={[{ width: size, height: size, borderRadius: radius }, styles.frame, style]}>
      <ArtworkImage src={coverSrc} size={size} radius={radius} resolution={1000} />
      {!!source && (
        <VideoView
          player={videoPlayer}
          style={[StyleSheet.absoluteFill, { opacity: ready ? 1 : 0 }]}
          contentFit="cover"
          nativeControls={false}
          allowsPictureInPicture={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderCurve: 'continuous',
  },
});
