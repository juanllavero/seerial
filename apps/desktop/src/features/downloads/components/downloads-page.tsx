import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useServerStore } from '@seerial/stores';
import { LogIn, Trash2 } from 'lucide-react';
import { memo, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import AppAlertDialog from '@/shared/components/app-alert-dialog';
import { NavigationButton, NavigationScrollView } from '@/shared/components/navigation';
import { ListTitle, Tertiary } from '@/shared/components/text';
import Image from '@/shared/components/ui/image';
import { downloadsFolder, useDownloadsStore } from '../catalog';
import { useConnectivityStore } from '../connectivity-store';
import { formatBytes, getDiskSpace } from '../format';
import { removeDownloads } from '../queue';
import type { Catalog } from '../types';
import DownloadBadge from './download-badge';

interface Card {
  id: string;
  title: string;
  image: string;
  path: string;
  keys: string[];
}

function buildRows(catalog: Catalog) {
  const entries = Object.values(catalog.entries);
  const keysOf = (match: (entry: (typeof entries)[number]) => boolean) =>
    entries.filter(match).map((entry) => entry.key);
  const cards = <T,>(
    records: Record<string, T>,
    build: (id: string, record: T) => Omit<Card, 'id'>,
  ): Card[] =>
    Object.entries(records)
      .map(([id, record]) => ({ id, ...build(id, record) }))
      .filter((card) => card.keys.length > 0);

  return {
    movies: cards(catalog.movies, (id, movie) => ({
      title: movie.name,
      image: movie.coverSrc,
      path: `/downloads/details/movie/${id}`,
      keys: keysOf((entry) => entry.movieId === id),
    })),
    series: cards(catalog.series, (id, series) => ({
      title: series.name,
      image: series.coverSrc,
      path: `/downloads/details/series/${id}`,
      keys: keysOf((entry) => entry.seriesId === id),
    })),
    music: [
      ...cards(catalog.albums, (id, album) => ({
        title: album.title,
        image: album.coverSrc,
        path: `/downloads/details/album/${id}`,
        // Songs that only came with a playlist show in the playlist
        keys: keysOf((entry) => entry.albumId === id && !!entry.inAlbum),
      })),
      ...cards(catalog.playlists, (id, playlist) => ({
        title: playlist.title,
        image: playlist.coverSrc || (playlist.images?.[0] ?? ''),
        path: `/downloads/details/playlist/${id}`,
        keys: keysOf((entry) => entry.playlistIds.includes(id)),
      })),
    ],
  };
}

function Row({ title, cards, square }: { title: string; cards: Card[]; square?: boolean }) {
  const navigate = useNavigate();
  const [focused, setFocused] = useState<string>();
  const catalog = useDownloadsStore((state) => state.catalog);

  return (
    <div className="flex w-full flex-col gap-[1.5dvh]">
      <ListTitle>{title}</ListTitle>
      <NavigationScrollView
        direction="horizontal"
        scrollMode="center"
        className="w-full gap-6 px-[4rem] py-[1dvh]"
        focusedElementId={focused}
        isRestoringFocus={false}
      >
        {cards.map((card) => {
          const ready = card.keys.some((key) => catalog.entries[key]?.status === 'done');
          const focusKey = `download-card-${card.id}`;
          return (
            <NavigationButton
              key={card.id}
              customKey={focusKey}
              variant="ghost"
              className="h-auto! max-h-none! w-[20dvh] shrink-0 flex-col rounded-xl! p-2!"
              onFocus={() => setFocused(focusKey)}
              // Nothing to open until something of it is on the device
              onClick={() => ready && navigate(card.path)}
            >
              <div className={`flex w-full flex-col gap-2 ${ready ? '' : 'opacity-50'}`}>
                <Image
                  url={card.image}
                  aspectRatio={square ? '1/1' : '2/3'}
                  width="100%"
                  tmdbSize="w500"
                  className="rounded-lg"
                />
                <div className="flex items-center justify-center gap-2">
                  <Tertiary className="truncate text-current!">{card.title}</Tertiary>
                  <DownloadBadge keys={card.keys} />
                </div>
              </div>
            </NavigationButton>
          );
        })}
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

  const rows = useMemo(() => buildRows(catalog), [catalog]);
  const used = Object.values(catalog.entries).reduce((sum, entry) => sum + entry.size, 0);
  const count = Object.keys(catalog.entries).length;

  // biome-ignore lint/correctness/useExhaustiveDependencies: read again when the downloads change
  useEffect(() => {
    getDiskSpace(downloadsFolder()).then(setSpace).catch(console.error);
  }, [used, count]);

  // The first card, or the button when there is none
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the page opens
  useEffect(() => {
    const first = [...rows.movies, ...rows.series, ...rows.music][0];
    const focusKey = first ? `download-card-${first.id}` : 'downloads-delete';
    const timeout = window.setTimeout(() => setFocus(focusKey), 100);
    return () => window.clearTimeout(timeout);
  }, []);

  const usedShare = space ? ((space.total - space.free) / space.total) * 100 : 0;
  const downloadsShare = space ? (used / space.total) * 100 : 0;

  return (
    <div className="flex h-full w-full flex-col gap-[3dvh] overflow-y-auto py-[3dvh]">
      <div className="flex items-center gap-6 px-[4rem]">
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
          customKey="downloads-delete"
          icon={<Trash2 size="2.6dvh" />}
          text={t('removeAllDownloads')}
          disabled={!count}
          onClick={() => setConfirmDelete(true)}
        />
        {!hasSession && (
          <NavigationButton
            icon={<LogIn size="2.6dvh" />}
            text={t('goToLogin')}
            onClick={() => navigate('/login', { state: { fromDownloads: true } })}
          />
        )}
      </div>

      {offline && <Tertiary className="px-[4rem] text-white/60">{t('offlineNotice')}</Tertiary>}
      {!count && <Tertiary className="px-[4rem]">{t('noDownloads')}</Tertiary>}

      {rows.movies.length > 0 && <Row title={t('movies')} cards={rows.movies} />}
      {rows.series.length > 0 && <Row title={t('shows')} cards={rows.series} />}
      {rows.music.length > 0 && <Row title={t('music')} cards={rows.music} square />}

      <AppAlertDialog
        open={confirmDelete}
        title={t('removeAllDownloads')}
        description={t('removeAllDownloadsConfirm')}
        secondaryAction={{ label: t('cancel'), onPress: () => setConfirmDelete(false) }}
        primaryAction={{
          label: t('removeAllDownloads'),
          onPress: () => {
            setConfirmDelete(false);
            void removeDownloads(Object.keys(catalog.entries)).catch(console.error);
          },
        }}
      />
    </div>
  );
}

export default memo(DownloadsPage);
