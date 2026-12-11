import { getCurrentFocusKey, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { type DetailsData, type LibraryType, LibraryTypes } from '@seerial/domain';
import { useServerStore } from '@seerial/stores';
import { LogIn, Trash2 } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import { NavigationButton, NavigationScrollView } from '@/shared/components/navigation';
import { ListTitle, Tertiary } from '@/shared/components/text';
import ContentCard from '@/shared/components/ui/content-card';
import { useKeyboardBack } from '@/shared/hooks/use-keyboard-back';
import { NavigationFocusKeys } from '@/shared/navigation/constants';
import { downloadsFolder, useDownloadsStore } from '../catalog';
import { useConnectivityStore } from '../connectivity-store';
import { albumDetails, movieDetails, seriesDetails } from '../details';
import { formatBytes, getDiskSpace } from '../format';
import { removeDownloads } from '../queue';
import type { Catalog } from '../types';
import { type DownloadSummary, summarize } from '../use-download-summary';

const DELETE_KEY = 'downloads-delete';
const CARD_PREFIX = 'download-card-';
/** Card to come back to after visiting one of them */
let lastFocusedCard: string | undefined;

interface Card {
  focusKey: string;
  title: string;
  image: string;
  path: string;
  libraryType: LibraryType;
  details?: DetailsData;
  summary: DownloadSummary;
  /** Something of it is on the device */
  ready: boolean;
}

type CardData = Omit<Card, 'focusKey' | 'summary' | 'ready'>;

function buildRows(catalog: Catalog) {
  const entries = Object.values(catalog.entries);
  const cards = <T,>(
    section: string,
    records: Record<string, T>,
    match: (id: string) => (entry: (typeof entries)[number]) => boolean,
    build: (id: string, record: T) => CardData,
  ): Card[] =>
    Object.entries(records).flatMap(([id, record]) => {
      const keys = entries.filter(match(id)).map((entry) => entry.key);
      if (!keys.length) return [];
      return [
        {
          ...build(id, record),
          focusKey: `${CARD_PREFIX}${section}-${id}`,
          summary: summarize(catalog.entries, keys),
          ready: keys.some((key) => catalog.entries[key]?.status === 'done'),
        },
      ];
    });

  return {
    movies: cards(
      'movie',
      catalog.movies,
      (id) => (entry) => entry.movieId === id,
      (id, movie) => ({
        title: movie.name,
        image: movie.coverSrc,
        path: `/downloads/details/movie/${id}`,
        libraryType: LibraryTypes.MOVIES,
        details: movieDetails(movie),
      }),
    ),
    series: cards(
      'series',
      catalog.series,
      (id) => (entry) => entry.seriesId === id,
      (id, series) => ({
        title: series.name,
        image: series.coverSrc,
        path: `/downloads/details/series/${id}`,
        libraryType: LibraryTypes.SHOWS,
        details: seriesDetails(series),
      }),
    ),
    music: [
      ...cards(
        'album',
        catalog.albums,
        // Songs that only came with a playlist show in the playlist
        (id) => (entry) => entry.albumId === id && !!entry.inAlbum,
        (id, album) => ({
          title: album.title,
          image: album.coverSrc,
          path: `/downloads/details/album/${id}`,
          libraryType: LibraryTypes.MUSIC,
          details: albumDetails(album),
        }),
      ),
      ...cards(
        'playlist',
        catalog.playlists,
        (id) => (entry) => entry.playlistIds.includes(id),
        // The playlist screen builds its own header
        (id, playlist) => ({
          title: playlist.title,
          image: playlist.coverSrc || (playlist.images?.[0] ?? ''),
          path: `/downloads/details/playlist/${id}`,
          libraryType: LibraryTypes.MUSIC,
        }),
      ),
    ],
  };
}

interface RowProps {
  title: string;
  cards: Card[];
  square?: boolean;
  focused: string | undefined;
  onFocus: (focusKey: string) => void;
  /** The first row: "up" from it reaches the buttons above the lists */
  first: boolean;
}

function Row({ title, cards, square, focused, onFocus, first }: RowProps) {
  const navigate = useNavigate();

  return (
    <div className="flex w-full min-w-0 shrink-0 flex-col gap-[1.5dvh]">
      <ListTitle>{title}</ListTitle>
      <NavigationScrollView
        direction="horizontal"
        className="w-full min-w-0 gap-(--card-gap) py-[1dvh]"
        scrollMode="center"
        focusedElementId={focused}
        isRestoringFocus={false}
      >
        {cards.map((card) => (
          <div key={card.focusKey} className={`shrink-0 ${card.ready ? '' : 'opacity-50'}`}>
            <ContentCard
              customKey={card.focusKey}
              title={card.title}
              subtitle={typeof card.summary === 'number' ? `${card.summary}%` : undefined}
              imgSrc={card.image ?? ''}
              width="25vh"
              aspectRatio={square ? '1' : '2/3'}
              onFocus={() => onFocus(card.focusKey)}
              // By position alone the focus would jump over the buttons to the top bar
              onArrowPress={(direction) => {
                if (!first || direction !== 'up') return true;
                setFocus(DELETE_KEY);
                return false;
              }}
              action={() => {
                // Nothing to open until something of it is on the device
                if (!card.ready) return;
                navigate(card.path, {
                  state: { cachedDetails: card.details, libraryType: card.libraryType },
                });
              }}
            />
          </div>
        ))}
      </NavigationScrollView>
    </div>
  );
}

function DownloadsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const catalog = useDownloadsStore((state) => state.catalog);
  const offline = useConnectivityStore((state) => state.offline);
  const hasSession = useServerStore((state) => !!state.currentUser && !!state.selectedServer);
  const [space, setSpace] = useState<{ free: number; total: number }>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [focused, setFocused] = useState<string | undefined>(lastFocusedCard);

  const rows = useMemo(() => buildRows(catalog), [catalog]);
  const used = Object.values(catalog.entries).reduce((sum, entry) => sum + entry.size, 0);
  const count = Object.keys(catalog.entries).length;

  const handleFocus = (focusKey: string) => {
    lastFocusedCard = focusKey;
    setFocused(focusKey);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: read again when the downloads change
  useEffect(() => {
    getDiskSpace(downloadsFolder()).then(setSpace).catch(console.error);
  }, [used, count]);

  // The card left behind, the first one, or the button when there is none
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the page opens
  useEffect(() => {
    const cards = [...rows.movies, ...rows.series, ...rows.music];
    const target =
      cards.find((card) => card.focusKey === lastFocusedCard)?.focusKey ?? cards[0]?.focusKey;
    if (target) setFocused(target);
    const timeout = window.setTimeout(() => setFocus(target ?? DELETE_KEY), 100);
    return () => window.clearTimeout(timeout);
  }, []);

  // As the other sections: from a card to the top bar, from there to the home
  useKeyboardBack({
    navigateOnBack: false,
    enabled: !confirmDelete,
    preAction: () => {
      if (offline) return;
      if (getCurrentFocusKey()?.startsWith(CARD_PREFIX)) {
        setFocus(NavigationFocusKeys.topBar.container);
      } else navigate('/home');
    },
  });

  const usedShare = space ? ((space.total - space.free) / space.total) * 100 : 0;
  const downloadsShare = space ? (used / space.total) * 100 : 0;
  const rowProps = { focused, onFocus: handleFocus };
  const firstRow = [rows.movies, rows.series, rows.music].find((cards) => cards.length > 0);

  /** Arrows of the buttons above the lists: down to the cards, up to the top bar. */
  const handleHeaderArrow = (direction: string) => {
    if (direction === 'down') {
      const cards = [...rows.movies, ...rows.series, ...rows.music];
      const target = cards.find((card) => card.focusKey === lastFocusedCard) ?? cards[0];
      if (target) setFocus(target.focusKey);
      return false;
    }
    if (direction === 'up') {
      if (!offline) setFocus(NavigationFocusKeys.topBar.container);
      return false;
    }
    return true;
  };

  return (
    // Above the gradient of the layout, which would cover the page
    <div className="relative z-10 flex h-full w-full flex-col gap-[3dvh] overflow-hidden pt-[2dvh]">
      <div className="flex shrink-0 items-center gap-6 px-[4rem]">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex h-[1.2dvh] w-full overflow-hidden rounded-full bg-white/15">
            <div className="bg-(--app-color)" style={{ width: `${downloadsShare}%` }} />
            <div
              className="bg-white/40"
              style={{ width: `${Math.max(usedShare - downloadsShare, 0)}%` }}
            />
          </div>
          {!!space && (
            <Tertiary>
              {t('diskUsage', {
                downloads: formatBytes(used),
                used: formatBytes(space.total - space.free),
                free: formatBytes(space.free),
              })}
            </Tertiary>
          )}
        </div>
        <NavigationButton
          customKey={DELETE_KEY}
          icon={<Trash2 size="2.6dvh" />}
          text={t('removeAllDownloads')}
          disabled={!count}
          onClick={() => setConfirmDelete(true)}
          onArrowPress={handleHeaderArrow}
        />
        {!hasSession && (
          <NavigationButton
            icon={<LogIn size="2.6dvh" />}
            text={t('goToLogin')}
            onClick={() => navigate('/login', { state: { fromDownloads: true } })}
            onArrowPress={handleHeaderArrow}
          />
        )}
      </div>

      {offline && <Tertiary className="px-[4rem] text-white/60">{t('offlineNotice')}</Tertiary>}
      {!count && <Tertiary className="px-[4rem]">{t('noDownloads')}</Tertiary>}

      <NavigationScrollView
        direction="vertical"
        className="w-full min-h-0 flex-1 gap-6 pb-[5dvh]"
        scrollMode="center"
        focusedElementId={focused}
        isRestoringFocus={false}
      >
        {rows.movies.length > 0 && (
          <Row
            title={t('movies')}
            cards={rows.movies}
            first={firstRow === rows.movies}
            {...rowProps}
          />
        )}
        {rows.series.length > 0 && (
          <Row
            title={t('shows')}
            cards={rows.series}
            first={firstRow === rows.series}
            {...rowProps}
          />
        )}
        {rows.music.length > 0 && (
          <Row
            title={t('music')}
            cards={rows.music}
            square
            first={firstRow === rows.music}
            {...rowProps}
          />
        )}
      </NavigationScrollView>

      <AppAlertDialog
        open={confirmDelete}
        title={t('removeAllDownloads')}
        description={t('removeAllDownloadsConfirm')}
        secondaryAction={{
          label: t('cancel'),
          onPress: () => {
            setConfirmDelete(false);
            setTimeout(() => setFocus(DELETE_KEY), 50);
          },
        }}
        primaryAction={{
          label: t('removeAllDownloads'),
          onPress: () => {
            setConfirmDelete(false);
            void removeDownloads(Object.keys(catalog.entries)).catch(console.error);
            setTimeout(() => setFocus(NavigationFocusKeys.topBar.container), 50);
          },
        }}
      />
    </div>
  );
}

export default memo(DownloadsPage);
