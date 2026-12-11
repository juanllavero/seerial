import { useGetAlbum } from '@seerial/api';
import { type Album, type DetailsData, type LibraryType, LibraryTypes } from '@seerial/domain';
import { memo } from 'react';
import { useLocation, useParams } from 'react-router';
import { AlbumDetails } from '@/features/details';
import { useAlbumHeader, useAlbumMetadata } from '@/features/details/shared/use-online-metadata';

function AlbumDetailsPage() {
  const { albumId } = useParams();
  const { state } = useLocation();
  const cachedDetails: DetailsData | undefined = state?.cachedDetails;
  const focusSongId: string | undefined = state?.focusSongId;
  // Entry points that do not know them (continue watching, search…) fall back to the item itself
  const libraryType = (state?.libraryType as LibraryType | undefined) ?? LibraryTypes.MUSIC;
  const collectionBackgroundSrc: string | undefined = state?.collectionBackgroundSrc;

  const { data: album, isLoading } = useGetAlbum<Album>(albumId ?? '', {
    enabled: !!albumId,
  });

  useAlbumMetadata(album);
  const details = useAlbumHeader(album, cachedDetails);

  const collectionId: string | undefined = state?.collectionId ?? album?.collectionId ?? undefined;

  return (
    <AlbumDetails
      album={album}
      isLoading={isLoading}
      details={details}
      initialFocusedSongId={focusSongId}
      collectionId={collectionId}
      libraryType={libraryType}
      fallbackBackgroundSrc={collectionBackgroundSrc}
    />
  );
}

export default memo(AlbumDetailsPage);
