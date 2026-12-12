import { API, useGet } from '@seerial/api';
import type { Movie, UpdateMovieDTO } from '@seerial/domain';
import { t as translate } from 'i18next';
import { shallow } from 'zustand/shallow';
import useEditDialog from '@/features/management/hooks/use-edit-dialog';
import { ImageType } from '@/shared/lib/constants';
import LabeledInputWrapper from '@/shared/forms/labeled-input-wrapper';
import FlexBox from '@/shared/ui/flex-box';
import SelectableWrapper from '@/shared/ui/selectable-wrapper';
import { ModalWrapper } from '@/shared/ui/modal-wrapper';
import { useDialogStore } from '../../../stores/dialog-store';
import GenericFormTab from '../components/generic-form-tab';
import ImageListTab from '../components/image-list-tab';
import { movieInfoConfig, movieTagsConfig } from '../forms-config';
import MediaTab from '../media-tab';

interface MovieImageState {
  logos: string[];
  selectedLogo: string;
  backgrounds: string[];
  selectedBackground: string;
  posters: string[];
  selectedPoster: string;
  /** Title next to the logo: of the collection (`default`), always (`on`) or never (`off`) */
  titleWithLogo: 'default' | 'on' | 'off';
}

function MovieDialog() {
  const { payload, closeDialog } = useDialogStore(
    (state) => ({
      payload: state.payload,
      closeDialog: state.closeDialog,
    }),
    shallow,
  );
  const { id } = payload as { id: string };
  const { data: movie } = useGet<Movie>(API.movies.get(id));

  const { control, images, selectedTab, setSelectedTab, handleUpdate, t } = useEditDialog<
    Movie,
    MovieImageState,
    UpdateMovieDTO
  >({
    entity: movie,
    configs: [movieInfoConfig, movieTagsConfig],
    initialImages: {
      logos: [],
      selectedLogo: '',
      backgrounds: [],
      selectedBackground: '',
      posters: [],
      selectedPoster: '',
      titleWithLogo: 'default',
    },
    getImagesFromEntity: (m) => ({
      logos: m.logosUrls || [],
      backgrounds: m.backgroundsUrls || [],
      posters: m.coversUrls || [],
      selectedLogo: m.logoSrc || '',
      selectedPoster: m.coverSrc || '',
      selectedBackground: m.backgroundSrc || '',
      titleWithLogo:
        m.showTitleWithLogo == null ? 'default' : m.showTitleWithLogo ? 'on' : 'off',
    }),
    getExtraSubmitData: (imgs, m) => ({
      logoSrc: imgs.selectedLogo ?? m.logoSrc,
      showTitleWithLogo:
        imgs.titleWithLogo === 'default' ? null : imgs.titleWithLogo === 'on',
      coverSrc: imgs.selectedPoster ?? m.coverSrc,
      backgroundSrc: imgs.selectedBackground ?? m.backgroundSrc,
    }),
    apiUpdateUrl: movie ? API.movies.update(movie.id) : '',
    errorMessage: translate('errorMovieUpdate'),
    dtoKeys: [
      'name',
      'nameLock',
      'overview',
      'overviewLock',
      'year',
      'yearLock',
      'tagline',
      'taglineLock',
      'genres',
      'genresLock',
      'productionStudios',
      'productionStudiosLock',
      'directedBy',
      'directedByLock',
      'writtenBy',
      'writtenByLock',
      'creator',
      'creatorLock',
      'musicComposer',
      'musicComposerLock',
      'videoSrc',
      'musicSrc',
      'logoSrc',
      'showTitleWithLogo',
      'logosUrls',
      'backgroundSrc',
      'backgroundsUrls',
      'coverSrc',
      'coversUrls',
    ],
  });

  if (!movie) return null;

  const titleWithLogoOptions = [
    { key: 'default', value: t('titleWithLogoDefault') },
    { key: 'on', value: t('titleWithLogoOn') },
    { key: 'off', value: t('titleWithLogoOff') },
  ];

  return (
    <ModalWrapper
      title={`${t('editButton')} ${movie.name}`}
      tabs={[
        {
          title: t('generalButton'),
          content: <GenericFormTab config={movieInfoConfig} control={control} />,
        },
        {
          title: t('tags'),
          content: <GenericFormTab config={movieTagsConfig} control={control} />,
        },
        { title: t('media'), content: <MediaTab movie={movie} /> },
        {
          title: t('logosButton'),
          content: (
            <FlexBox direction="column" gap={1} height="100%">
              <LabeledInputWrapper direction="row" label={t('titleWithLogo')}>
                <SelectableWrapper
                  options={titleWithLogoOptions}
                  value={titleWithLogoOptions.find((o) => o.key === images.titleWithLogo)?.value}
                  onValueChange={(key: string) =>
                    images.setTitleWithLogo(key as MovieImageState['titleWithLogo'])
                  }
                />
              </LabeledInputWrapper>
              <ImageListTab
                imagesList={images.logos}
                type={ImageType.LOGO}
                allowDeselect
                artwork={{ owner: 'movie', id: movie.id, field: 'logoSrc' }}
                selectImage={images.setSelectedLogo}
                selectedImage={images.selectedLogo}
              />
            </FlexBox>
          ),
        },
        {
          title: t('backgroundsButton'),
          content: (
            <ImageListTab
              imagesList={images.backgrounds}
              artwork={{ owner: 'movie', id: movie.id, field: 'backgroundSrc' }}
              selectImage={images.setSelectedBackground}
              selectedImage={images.selectedBackground}
            />
          ),
        },
        {
          title: t('postersButton'),
          content: (
            <ImageListTab
              imagesList={images.posters}
              artwork={{ owner: 'movie', id: movie.id, field: 'coverSrc' }}
              selectImage={images.setSelectedPoster}
              selectedImage={images.selectedPoster}
              type={ImageType.POSTER}
            />
          ),
        },
      ]}
      isOpen={true}
      close={closeDialog}
      onAccept={handleUpdate}
      activeTab={selectedTab}
      onTabChange={setSelectedTab}
    />
  );
}

export default MovieDialog;
