import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useGetAnimatedArtwork } from '@seerial/api';
import type { Album, DetailsData, LibraryType } from '@seerial/domain';
import { useIsAdmin } from '@seerial/hooks';
import { useGradientStore, useMusicStore, useServerStore } from '@seerial/stores';
import { useQueryClient } from '@tanstack/react-query';
import { PlayIcon, Shuffle } from 'lucide-react';
import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { shallow } from 'zustand/shallow';
import { DetailsWithRelatedContent, useRelatedContent } from '@/features/details';
import { albumActions } from '@/features/downloads/actions';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import GradientBackground from '@/shared/components/backgrounds/gradient-background';
import PageBackground from '@/shared/components/backgrounds/page-background';
import { NavigationContainer, NavigationScrollView } from '@/shared/components/navigation';
import Page from '@/shared/components/page';
import CardContextMenu from '@/shared/components/ui/card-context-menu';
import FlexBox from '@/shared/components/ui/flex-box';
import Image from '@/shared/components/ui/image';
import { useCoverRadius } from '@/shared/hooks/use-cover-radius';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { useSettingsStore } from '@/shared/stores';
import {
  cardImageOf,
  useCardEntering,
  useCardLeaving,
  useCoverHidden,
  useRiseBase,
} from '@/shared/transitions/card-transition';
import { getScrollDestination, scrollSmoothlyTo } from '@/shared/utils/scroll-follower';
import AlbumActionButton from './components/album-action-button';
import AlbumDescription from './components/album-description';
import AlbumInfo from './components/album-info';
import DescriptionOverlay from './components/description-overlay';
import SongsList, { getPlaybackQueue, useVideoReturnSongId } from './components/songs-list';
import { refreshMetadataItems } from './refresh-metadata-action';

interface AlbumDetailsProps {
  album: Album | undefined;
  isLoading: boolean;
  details: DetailsData | undefined;
  initialFocusedSongId?: string;
  collectionId?: string;
  libraryType?: LibraryType;
  fallbackBackgroundSrc?: string;
  /** Show the songs in the order the server sent them (playlists) instead of by disc/track. */
  keepSongOrder?: boolean;
}

function AlbumDetails({
  album,
  isLoading,
  details,
  initialFocusedSongId,
  collectionId,
  libraryType,
  fallbackBackgroundSrc,
  keepSongOrder,
}: AlbumDetailsProps) {
  const navigate = useNavigate();
  const setGradientImageSrc = useGradientStore((state) => state.setGradientImageSrc);
  const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(false);
  const [focusedSongId, setFocusedSongId] = useState<string | undefined>(undefined);
  const { cardRoundness } = useSettingsStore(
    (s) => ({
      cardRoundness: s.settings.cardRoundness,
    }),
    shallow,
  );

  useEffect(() => {
    if (!isLoading && !album) {
      setIsErrorDialogOpen(true);
    }
  }, [album, isLoading]);

  useEffect(() => {
    const src = details?.coverSrc || album?.coverSrc || fallbackBackgroundSrc || '';
    setGradientImageSrc(src);
    return () => setGradientImageSrc('');
  }, [details?.coverSrc, album?.coverSrc, fallbackBackgroundSrc, setGradientImageSrc]);

  useEffect(() => {
    if (initialFocusedSongId) {
      setFocusedSongId(initialFocusedSongId);
    }
  }, [initialFocusedSongId]);

  return (
    <DetailsWithRelatedContent
      collectionId={collectionId}
      // `keepSongOrder`: the "album" is a playlist
      playlistId={keepSongOrder ? album?.id : undefined}
      currentItemId={album?.id}
      currentItemType="album"
      libraryType={libraryType}
      backgroundSrc={details?.backgroundSrc ?? fallbackBackgroundSrc}
      background={
        <>
          {/* The colors of the cover: already there when the page comes in (the shared gradient of
              the layout changes with a delay and a crossfade) */}
          <GradientBackground
            imageSrc={details?.coverSrc || album?.coverSrc || fallbackBackgroundSrc || ''}
            index={0}
          />
          <PageBackground imageSrc={details?.backgroundSrc ?? fallbackBackgroundSrc} />
        </>
      }
    >
      <AlbumDetailsContent
        album={album}
        details={details}
        focusedSongId={focusedSongId}
        setFocusedSongId={setFocusedSongId}
        cardRoundness={cardRoundness}
        isErrorDialogOpen={isErrorDialogOpen}
        navigate={navigate}
        keepSongOrder={keepSongOrder}
      />
    </DetailsWithRelatedContent>
  );
}

interface AlbumDetailsContentProps {
  album: Album | undefined;
  details: DetailsData | undefined;
  focusedSongId: string | undefined;
  setFocusedSongId: (id: string | undefined) => void;
  cardRoundness: string;
  isErrorDialogOpen: boolean;
  navigate: ReturnType<typeof useNavigate>;
  keepSongOrder?: boolean;
}

const MORE_OPTIONS_KEY = 'album-more-options';
const COVER_SIZE = 'min(56dvh, 32vw)';

/**
 * Going up from the songs to the buttons: the list follows the focused song, so it can stop short
 * of the top and leave the header cut. Called when a button is focused; does nothing at the top.
 */
function scrollDetailsToTop(buttonKey: string) {
  const container = document
    .querySelector(`[data-focus-key="${buttonKey}"]`)
    ?.closest<HTMLElement>('.overflow-y-auto');
  if (!container || getScrollDestination(container, 'scrollTop') <= 0) return;
  scrollSmoothlyTo(container, 'scrollTop', 0);
}

interface AlbumMoreOptionsProps {
  album: Album;
  isPlaylist: boolean;
  /** Opens the related content: the buttons are the last thing on the screen (no songs) */
  onDown?: () => void;
}

function AlbumMoreOptions({ album, isPlaylist, onDown }: AlbumMoreOptionsProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const isAdmin = useIsAdmin();
  const queryClient = useQueryClient();

  return (
    <>
      <AlbumActionButton
        customKey={MORE_OPTIONS_KEY}
        label={t('moreButton')}
        onClick={() => setOpen(true)}
        onFocus={() => scrollDetailsToTop(MORE_OPTIONS_KEY)}
        onArrowPress={(direction) => {
          if (direction === 'down' && onDown) {
            onDown();
            return false;
          }
          return true;
        }}
      />
      {open && (
        <CardContextMenu
          title={album.title}
          previousFocusKey={MORE_OPTIONS_KEY}
          onClose={() => setOpen(false)}
          items={[
            ...albumActions(album, isPlaylist).map(({ label, run }) => ({ label, action: run })),
            ...refreshMetadataItems(
              isPlaylist ? { playlistId: album.id } : { albumId: album.id },
              isAdmin,
              queryClient,
            ),
          ]}
        />
      )}
    </>
  );
}

function AlbumDetailsContent({
  album,
  details,
  focusedSongId,
  setFocusedSongId,
  cardRoundness,
  isErrorDialogOpen,
  navigate,
  keepSongOrder,
}: AlbumDetailsContentProps) {
  const { navigateToRelated, hasRelatedContent } = useRelatedContent();
  const isCoverHidden = useCoverHidden();
  const { pathname } = useLocation();
  const isEntering = useCardEntering();
  const isLeaving = useCardLeaving();
  const riseBaseMs = useRiseBase();
  const miniPlayerActive = useMusicStore((state) => state.isShown && !state.isExpanded);
  const serverUrl = useServerStore((state) => state.selectedServer?.url ?? '');
  const [videoBlobUrl, setVideoBlobUrl] = useState<string | null>(null);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const { t } = useTranslation();
  const [isDescriptionOpen, setIsDescriptionOpen] = useState(false);
  const videoReturnSongId = useVideoReturnSongId();
  // The corners of the cards, in the proportion of this much bigger cover
  const coverRadius = useCoverRadius(cardRoundness, 60);

  const riseStyle =
    isEntering && !isLeaving ? { ['--rise-delay' as string]: `${riseBaseMs}ms` } : undefined;

  // While the description is open, back closes it instead of leaving the page
  useKeyboardBack({ enabled: !isDescriptionOpen, navigateOnBack: true });

  // Back from the video of a song, the focus returns to it
  useEffect(() => {
    if (!videoReturnSongId) setFocus(NavigationFocusKeys.details.playButton);
  }, [videoReturnSongId]);

  /** Plays the album from its first song, or from a random one with the queue shuffled. */
  const playAlbum = (shuffle: boolean) => {
    const queue = getPlaybackQueue(album?.songs ?? [], keepSongOrder);
    const song = queue[shuffle ? Math.floor(Math.random() * queue.length) : 0];
    if (!album || !song) return;

    const { setIsShuffling, setPlaybackContext } = useMusicStore.getState();
    setIsShuffling(shuffle);
    setPlaybackContext(song, album, queue);
  };

  // Playlists don't have a single album artwork
  const albumFolderPath = keepSongOrder ? undefined : album?.folder;
  const { data: animatedBlob } = useGetAnimatedArtwork({
    enabled: !!albumFolderPath && !!serverUrl,
    params: albumFolderPath ? { localPath: albumFolderPath, variant: 'square' } : undefined,
    queryKey: ['images', 'animatedArtwork', 'square', serverUrl, albumFolderPath],
  });

  useEffect(() => {
    if (!animatedBlob) return;

    const url = URL.createObjectURL(animatedBlob);
    setVideoBlobUrl(url);

    return () => {
      URL.revokeObjectURL(url);
      setVideoBlobUrl(null);
      setIsVideoReady(false);
    };
  }, [animatedBlob]);

  return (
    <Page padding="0" justify="end" fullScreen>
      <FlexBox padding="0" height={'100%'} width={'100%'} className="z-10">
        <div className="flex h-full w-[43vw] shrink-0 flex-col gap-[4.5dvh] pt-[11.7dvh] pl-[6.4vw]">
          {/* The cover is always there; the animated artwork fades in over it once it can play */}
          <div
            data-shared-cover
            className="relative shrink-0 overflow-hidden"
            // The poster of the card is on its way here (or has just left): it is the one drawn
            style={{
              width: COVER_SIZE,
              height: COVER_SIZE,
              opacity: isCoverHidden ? 0 : 1,
              borderRadius: coverRadius,
            }}
          >
            <Image
              url={details?.coverSrc ?? album?.coverSrc ?? ''}
              className="rounded-[inherit]"
              width={COVER_SIZE}
              height={COVER_SIZE}
              // The cover may still be loading when the poster lands: the picture of the card stays
              standInSrc={cardImageOf(pathname)}
              eager
            />
            {videoBlobUrl && (
              <video
                key={videoBlobUrl}
                src={videoBlobUrl}
                autoPlay
                loop
                muted
                playsInline
                onCanPlay={() => setIsVideoReady(true)}
                className="absolute inset-0 rounded-[inherit] object-cover"
                // Inline: global.css forces `height: 100%` on every <video>
                style={{
                  width: '100%',
                  height: '100%',
                  opacity: isVideoReady ? 1 : 0,
                  transition: 'opacity 700ms ease-in-out',
                }}
              />
            )}
          </div>
          <div
            className={`${isLeaving ? 'leave' : isEntering ? 'rise' : ''}`}
            style={{ width: COVER_SIZE, ...riseStyle }}
          >
            <AlbumInfo album={album} details={details} isPlaylist={!!keepSongOrder} />
          </div>
        </div>
        <NavigationScrollView
          direction="vertical"
          scrollMode="center"
          className={`min-w-0 flex-1 max-h-screen pt-[11.7dvh] pb-[10vh] mr-[6vw] ${isLeaving ? 'leave' : isEntering ? 'rise' : ''}`}
          style={riseStyle}
          focusedElementId={focusedSongId}
          isFocusBoundary
          focusBoundaryDirections={miniPlayerActive ? [] : ['up']}
          isRestoringFocus={false}
        >
          {!!details?.description && (
            <AlbumDescription
              text={details.description}
              onClick={() => setIsDescriptionOpen(true)}
              onFocus={() => scrollDetailsToTop(NavigationFocusKeys.details.descriptionButton)}
            />
          )}

          {/* As wide as the column, so "up" from any part of a song reaches the buttons and not
              the description, which is that wide too */}
          <NavigationContainer className="w-full shrink-0">
            <FlexBox gap={0.5} className="shrink-0 pt-[3dvh]!">
              <AlbumActionButton
                customKey={NavigationFocusKeys.details.playButton}
                label={t('playButton')}
                icon={<PlayIcon fill="currentColor" size={'2dvh'} />}
                onClick={() => playAlbum(false)}
                onFocus={() => scrollDetailsToTop(NavigationFocusKeys.details.playButton)}
              />
              <AlbumActionButton
                customKey={NavigationFocusKeys.details.markWatchedButton}
                label={t('shuffle')}
                icon={<Shuffle size={'2.4dvh'} />}
                onClick={() => playAlbum(true)}
                onFocus={() => scrollDetailsToTop(NavigationFocusKeys.details.markWatchedButton)}
              />
              {!!album && (
                <AlbumMoreOptions
                  album={album}
                  isPlaylist={!!keepSongOrder}
                  onDown={hasRelatedContent && !album.songs?.length ? navigateToRelated : undefined}
                />
              )}
            </FlexBox>
          </NavigationContainer>

          {!!album && (
            <SongsList
              album={album}
              songs={album.songs ?? []}
              keepOrder={keepSongOrder}
              focusedSongId={focusedSongId}
              onSongFocus={setFocusedSongId}
              onNavigateToRelated={hasRelatedContent ? navigateToRelated : undefined}
              restoreFocusSongId={videoReturnSongId}
            />
          )}
        </NavigationScrollView>
      </FlexBox>

      {/* Selected Album Songs */}

      {isDescriptionOpen && !!details?.description && (
        <DescriptionOverlay
          title={details.title}
          text={details.description}
          onClose={() => setIsDescriptionOpen(false)}
        />
      )}

      <AppAlertDialog
        open={isErrorDialogOpen}
        subtitle={'The album details could not be loaded. Please try again later.'}
        title="Album not found"
        primaryAction={{
          label: 'Go back',
          onPress: () => navigate(-1),
        }}
      />
    </Page>
  );
}

export default memo(AlbumDetails);
