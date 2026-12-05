import { getSignedSongStreamUrl, useGetAlbum } from '@seerial/api';
import type { Album } from '@seerial/domain';
import { useGradientStore, useMusicStore } from '@seerial/stores';
import { useEffect, useRef, useState } from 'react';
import { shallow } from 'zustand/shallow';

function MusicPlayer() {
  const { currentSong, initializeAudioRef, setAlbum } = useMusicStore(
    (state) => ({
      currentSong: state.currentSong,
      initializeAudioRef: state.initializeAudioRef,
      setAlbum: state.setAlbum,
    }),
    shallow,
  );
  const generateGradient = useGradientStore((state) => state.generateGradient);
  const localAudioRef = useRef<HTMLAudioElement>(null);
  const [audioSrc, setAudioSrc] = useState('');
  // Song whose file the browser could not play: the server converts it
  const [transcodeFile, setTranscodeFile] = useState<string | undefined>();
  const currentSongFile = currentSong?.fileSrc;

  // Get Album details
  const { data: album } = useGetAlbum<Album>(currentSong?.albumId ?? '', {
    enabled: Boolean(currentSong?.albumId),
  });

  useEffect(() => {
    if (localAudioRef.current) {
      const cleanup = initializeAudioRef(localAudioRef);

      return cleanup;
    }
  }, [initializeAudioRef]);

  // Songs are streamed through a short-lived signed URL
  useEffect(() => {
    if (!currentSongFile) {
      setAudioSrc('');
      return;
    }

    let cancelled = false;
    // The token must outlive the song: seeking asks for the file again
    getSignedSongStreamUrl({ filePath: currentSongFile, isWeb: true, expiresIn: '30m' })
      .then((url) => {
        const transcode = transcodeFile === currentSongFile ? '&transcode=true' : '';
        if (!cancelled) setAudioSrc(url ? `${url}${transcode}` : '');
      })
      .catch(() => {
        if (!cancelled) setAudioSrc('');
      });

    return () => {
      cancelled = true;
    };
  }, [currentSongFile, transcodeFile]);

  // Handle gradient background
  useEffect(() => {
    if (album) {
      setAlbum(album);
      generateGradient(album.coverSrc, true);
    }
  }, [album, generateGradient, setAlbum]);

  // The element is always mounted so the store can attach its listeners to it once
  return (
    <audio
      ref={localAudioRef}
      src={audioSrc || undefined}
      onError={(e) => {
        const code = e.currentTarget.error?.code;
        const unsupported =
          code === MediaError.MEDIA_ERR_DECODE || code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED;
        if (unsupported && currentSongFile && transcodeFile !== currentSongFile) {
          setTranscodeFile(currentSongFile);
          return;
        }
        console.error('Audio loading error:', e);
      }}
      autoPlay
    >
      <track kind="captions" label="Captions" />
    </audio>
  );
}

export default MusicPlayer;
