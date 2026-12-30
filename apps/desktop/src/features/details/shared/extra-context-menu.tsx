import type { ExtrasOwner } from '@seerial/domain';
import { useMusicStore } from '@seerial/stores';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { stopMusic } from '@/features/music-player/hooks/use-music-player-mpv';
import { getSubtitleEditorPath } from '@/features/subtitle-editor';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import { goToPlayer } from '@/shared/transitions/screen-cover';
import type { MusicExtra } from './content-sections';

interface ExtraContextMenuProps {
  extra: MusicExtra;
  focusKey: string;
  owner: ExtrasOwner;
  /** Name of the collection or playlist. */
  ownerTitle: string | undefined;
  onClose: () => void;
}

/** What else can be done with a video of a collection (administrators). */
function ExtraContextMenu({ extra, focusKey, owner, ownerTitle, onClose }: ExtraContextMenuProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <CardContextMenu
      title={extra.title}
      previousFocusKey={focusKey}
      onClose={onClose}
      items={[
        {
          label: t('seEditSubtitles'),
          action: async () => {
            if (useMusicStore.getState().currentSong) await stopMusic();
            await goToPlayer(() =>
              navigate(
                getSubtitleEditorPath({
                  path: extra.src,
                  title: ownerTitle ? `${ownerTitle} - ${extra.title}` : extra.title,
                  ...owner,
                }),
              ),
            );
          },
        },
      ]}
    />
  );
}

export default ExtraContextMenu;
