import { API, useGet } from '@seerial/api';
import type { Video } from '@seerial/domain';
import { t as translate } from 'i18next';
import { shallow } from 'zustand/vanilla/shallow';
import useEditDialog from '@/features/management/hooks/use-edit-dialog';
import { ModalWrapper } from '@/shared/ui/modal-wrapper';
import { useDialogStore } from '../../../stores/dialog-store';
import GenericFormTab from '../components/generic-form-tab';
import ImageListTab from '../components/image-list-tab';
import VideoMediaInfo from '../components/video-media-info';
import { videoInfoConfig } from '../forms-config';

interface VideoImageState {
  images: string[];
  localFolder: string;
  selectedImage: string;
}

/** A video of a movie: one of its versions or one of its extras */
function VideoDialog() {
  const { payload, closeDialog } = useDialogStore(
    (state) => ({
      payload: state.payload,
      closeDialog: state.closeDialog,
    }),
    shallow,
  );
  const { id } = payload as { id: string };
  const { data: video } = useGet<Video>(API.videos.get(id));

  const { control, images, selectedTab, setSelectedTab, handleUpdate, t } = useEditDialog<
    Video,
    VideoImageState
  >({
    entity: video ?? null,
    configs: [videoInfoConfig],
    initialImages: { images: [], localFolder: '', selectedImage: '' },
    getImagesFromEntity: (v) => ({
      images: v.imgUrls || [],
      selectedImage: v.imgSrc || '',
      localFolder: `img/thumbnails/video/${v.id}`,
    }),
    getExtraSubmitData: (imgs, v) => ({
      imgSrc: imgs.selectedImage || v.imgSrc,
    }),
    apiUpdateUrl: video ? API.videos.update(video.id) : '',
    errorMessage: translate('errorVideoUpdate'),
    dtoKeys: ['title', 'imgSrc'],
  });

  if (!video) return null;

  return (
    <ModalWrapper
      title={`${t('editButton')} ${video.title}`}
      tabs={[
        {
          title: t('generalButton'),
          content: <GenericFormTab config={videoInfoConfig} control={control} />,
        },
        {
          title: t('thumbnailsButton'),
          content: (
            <ImageListTab
              imagesList={images.images}
              localFolder={images.localFolder}
              selectImage={images.setSelectedImage}
              selectedImage={images.selectedImage}
            />
          ),
        },
        { title: t('details'), content: <VideoMediaInfo videoId={video.id} /> },
      ]}
      isOpen={true}
      close={closeDialog}
      onAccept={handleUpdate}
      activeTab={selectedTab}
      onTabChange={setSelectedTab}
    />
  );
}

export default VideoDialog;
