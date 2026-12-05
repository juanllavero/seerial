import type { DropdownContent, Video } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDialogStore } from '@/features/management';
import Card from '@/shared/cards/card';
import { useIsMobile } from '@/shared/hooks/use-mobile';
import { getVideoProgress } from '@/shared/lib/react-utils';
import { Button } from '@/shared/ui/button';

interface VideoCardProps {
  video: Video;
  title: string;
  subtitle: string;
}

function VideoCard({ video, title, subtitle }: VideoCardProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const currentUser = useServerStore((state) => state.currentUser);
  const openDialog = useDialogStore((state) => state.openDialog);
  const watchList = video.watchLists?.find((list) => list.userId === currentUser?.id);
  const edit = () => openDialog('video', { id: video.id });

  // The card only shows these to administrators
  const menu: DropdownContent = {
    items: [
      {
        items: [
          { title: t('editButton'), action: edit },
          { title: t('removeButton'), action: () => openDialog('deleteVideo', { id: video.id }) },
        ],
      },
    ],
  };

  return (
    <Card
      itemKey={video.id}
      imgSrc={video.imgSrc}
      aspectRatio={16 / 9}
      width={isMobile ? '100%' : 400}
      progress={getVideoProgress(video.runtime, watchList?.timeWatched)}
      title={title}
      subtitle={subtitle}
      // Videos are not playable from the web client
      action={() => {}}
      hidePlayButton
      menu={menu}
      editModal={
        <Button
          variant={'ghost'}
          size={'icon'}
          title={t('editButton')}
          onClick={(e) => {
            e.stopPropagation();
            edit();
          }}
        >
          <Pencil size={16} />
        </Button>
      }
      errorSrc="/img/Default_video_thumbnail.jpg"
    />
  );
}

export default VideoCard;
