import type { Video } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useMusicStore } from '@seerial/stores';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useConnectivityStore } from '@/features/downloads/connectivity-store';
import { stopMusic } from '@/features/music-player/hooks/use-music-player-mpv';
import { goToPlayer } from '@/shared/transitions/screen-cover';
import { getSubtitleEditorPath } from './index';

/**
 * The "Edit subtitles" entry of the menus of a video of the library (a movie, an episode), for
 * administrators. Empty when the video has no file to subtitle or the server cannot be reached.
 */
export function useSubtitleEditorActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();
  const offline = useConnectivityStore((state) => state.offline);

  return useCallback(
    (video: Video | null | undefined, title?: string) => {
      if (!isAdmin || offline || !video?.fileSrc) return [];
      return [
        {
          label: t('seEditSubtitles'),
          run: async () => {
            if (useMusicStore.getState().currentSong) await stopMusic();
            await goToPlayer(() =>
              navigate(
                getSubtitleEditorPath({
                  path: video.fileSrc,
                  title: title || video.title || '',
                  videoId: video.id,
                }),
              ),
            );
          },
        },
      ];
    },
    [isAdmin, navigate, offline, t],
  );
}
