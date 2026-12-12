import { API, seerialQueryClient, useGetCollection, useUpdate } from '@seerial/api';
import type { Collection, UpdateCollectionDTO } from '@seerial/domain';
import { useWebSocketStore } from '@seerial/stores';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { shallow } from 'zustand/shallow';
import useFormState from '@/shared/hooks/use-form-state';
import { ImageType } from '@/shared/lib/constants';
import { showToast } from '@/shared/lib/react-utils';
import { ModalWrapper } from '@/shared/ui/modal-wrapper';
import { useDialogStore } from '../../../stores/dialog-store';
import ImageListTab from '../components/image-list-tab';
import CollectionInfoTab from './components/collection-info-tab';

interface CollectionFormState {
  title: string;
  description: string;
  covers: string[];
  selectedCover: string;
  backgrounds: string[];
  selectedBackground: string;
  showTitlesWithLogo: boolean;
}

function CollectionDialog() {
  const { t } = useTranslation();
  const connectWS = useWebSocketStore((state) => state.connectWS);
  const { payload, closeDialog } = useDialogStore(
    (state) => ({
      payload: state.payload,
      closeDialog: state.closeDialog,
    }),
    shallow,
  );
  // Opened from music, the poster that is edited is the one of the music of the collection
  const { id, type } = payload as { id: string; type?: string };
  const kind = type === 'Music' ? 'music' : undefined;
  const { data: collection } = useGetCollection(id);

  const [selectedTab, setSelectedTab] = useState<string | undefined>();
  const { update } = useUpdate<Collection>();

  const form = useFormState<CollectionFormState>({
    title: '',
    description: '',
    covers: [],
    selectedCover: '',
    backgrounds: [],
    selectedBackground: '',
    showTitlesWithLogo: false,
  });
  const { resetFormState } = form;

  useEffect(() => {
    if (!collection) return;

    resetFormState({
      title: collection.title ?? '',
      description: collection.description ?? '',
      covers: (kind ? [] : collection.coversUrls) ?? [],
      selectedCover: (kind ? collection.musicPosterSrc : collection.coverSrc) ?? '',
      backgrounds: collection.backgroundsUrls ?? [],
      selectedBackground: collection.backgroundSrc ?? '',
      showTitlesWithLogo: collection.showTitlesWithLogo ?? false,
    });
    setSelectedTab(t('generalButton'));
  }, [collection, kind, resetFormState, t]);

  if (!collection) return null;

  const handleEditCollection = async () => {
    await connectWS();

    // The server rejects any property that is not part of the DTO
    const response = await update(API.collections.update(collection.id, kind), {
      title: form.title,
      description: form.description,
      coverSrc: form.selectedCover,
      backgroundSrc: form.selectedBackground,
      // Music has no logos: its edit does not touch this
      ...(kind ? {} : { showTitlesWithLogo: form.showTitlesWithLogo }),
    } satisfies UpdateCollectionDTO);

    if (!response) {
      showToast('error', t('errorCollectionUpdate'));
      return;
    }

    seerialQueryClient.invalidateQueries();
    closeDialog();
  };

  const getWindowTitle = () => {
    return `${t('editButton')} ${collection.title}`;
  };

  return (
    <ModalWrapper
      title={getWindowTitle()}
      tabs={[
        {
          title: t('generalButton'),
          content: (
            <CollectionInfoTab
              title={form.title}
              setTitle={form.setTitle}
              description={form.description}
              setDescription={form.setDescription}
              showTitlesWithLogo={kind ? undefined : form.showTitlesWithLogo}
              setShowTitlesWithLogo={form.setShowTitlesWithLogo}
            />
          ),
        },
        {
          title: t('postersButton'),
          content: (
            <ImageListTab
              type={ImageType.POSTER}
              imagesList={form.covers}
              artwork={{ owner: 'collection', id: collection.id, field: 'coverSrc', kind }}
              selectImage={form.setSelectedCover}
              selectedImage={form.selectedCover}
            />
          ),
        },
        {
          title: t('backgroundsButton'),
          content: (
            <ImageListTab
              imagesList={form.backgrounds}
              artwork={{ owner: 'collection', id: collection.id, field: 'backgroundSrc' }}
              selectImage={form.setSelectedBackground}
              selectedImage={form.selectedBackground}
            />
          ),
        },
      ]}
      width="50rem"
      isOpen={true}
      close={closeDialog}
      onAccept={handleEditCollection}
      activeTab={selectedTab}
      onTabChange={setSelectedTab}
    />
  );
}

export default CollectionDialog;
