import { getSignedSongStreamUrl, getSignedVideoStreamUrlPassthrough } from '@seerial/api';
import { useMusicStore } from '@seerial/stores';
import { useEffect, useRef, useState } from 'react';
import { useDialogStore } from '@/features/management';
import { useSettingsStore } from '@/features/settings';
import { useBackgroundMediaStore } from './background-media-store';

interface Theme {
  kind: 'video' | 'music';
  src: string;
  file: string;
}

/** The file a signed URL points to: every signature is different, the file may be the same */
function fileOf(url: string): string {
  try {
    const payload = new URL(url, window.location.origin).searchParams.get('token')?.split('.')[1];
    return JSON.parse(atob((payload ?? '').replace(/-/g, '+').replace(/_/g, '/'))).path ?? url;
  } catch {
    return url;
  }
}

/** A theme video of any candidate wins over theme music, as in the desktop client */
async function findTheme(ids: string[]): Promise<Theme | null> {
  for (const localId of ids) {
    const src = await getSignedVideoStreamUrlPassthrough({
      filePath: 'none',
      localId,
      expiresIn: '30m',
    }).catch(() => '');
    if (src) return { kind: 'video', src, file: fileOf(src) };
  }
  for (const localId of ids) {
    const src = await getSignedSongStreamUrl({
      filePath: 'none',
      localId,
      isWeb: true,
      expiresIn: '30m',
    }).catch(() => '');
    if (src) return { kind: 'music', src, file: fileOf(src) };
  }
  return null;
}

/** Theme video or theme music behind the details of a movie or a series */
function BackgroundMedia() {
  const candidates = useBackgroundMediaStore((state) => state.candidates);
  const musicPlaying = useMusicStore((state) => state.isPlaying);
  // Dialogs have their own players (theme media previews)
  const dialogOpen = useDialogStore((state) => state.open !== null);
  const getClientSetting = useSettingsStore((state) => state.getClientSetting);
  const [theme, setTheme] = useState<Theme | null>(null);
  const [videoVisible, setVideoVisible] = useState(false);
  const mediaRef = useRef<HTMLMediaElement | null>(null);

  const enabled = getClientSetting('playBackgroundMusic', true) as boolean;
  const volume = Math.min(
    1,
    Math.max(0, Number(getClientSetting('backgroundMusicVolume', 30)) / 100),
  );
  const paused = musicPlaying || dialogOpen;

  useEffect(() => {
    if (!candidates) {
      setTheme(null);
      return;
    }
    let cancelled = false;
    void findTheme(candidates.split(',')).then((found) => {
      if (cancelled) return;
      setTheme((current) => (found && current?.file === found.file ? current : found));
    });
    return () => {
      cancelled = true;
    };
  }, [candidates]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new theme is a new element to start
  useEffect(() => {
    const media = mediaRef.current;
    if (!media) return;
    if (paused) {
      media.pause();
      return;
    }
    media.volume = volume;
    media.play().catch(() => {
      // Browsers block sound until the user interacts with the page: a video can go on muted
      if (media instanceof HTMLVideoElement) {
        media.muted = true;
        media.play().catch(() => undefined);
      }
    });
  }, [theme, paused, volume]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another video fades in again
  useEffect(() => {
    setVideoVisible(false);
  }, [theme?.file]);

  // The setting is about sound: without it the theme video is still shown, muted
  if (!theme || (!enabled && theme.kind === 'music')) return null;

  if (theme.kind === 'music') {
    return (
      // biome-ignore lint/a11y/useMediaCaption: a theme song has no captions
      <audio
        key={theme.file}
        ref={(element) => {
          mediaRef.current = element;
        }}
        src={theme.src}
        loop
      />
    );
  }

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-[-1] transition-opacity duration-700 ${
        videoVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* biome-ignore lint/a11y/useMediaCaption: a background video has no captions */}
      <video
        key={theme.file}
        ref={(element) => {
          mediaRef.current = element;
        }}
        src={theme.src}
        playsInline
        muted={!enabled}
        className="h-full w-full object-cover object-top brightness-50"
        onPlaying={() => setVideoVisible(true)}
        onEnded={() => setVideoVisible(false)}
        onError={() => setVideoVisible(false)}
      />
    </div>
  );
}

export default BackgroundMedia;
