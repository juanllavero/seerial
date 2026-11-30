import NetInfo from '@react-native-community/netinfo';
import { catalogApi } from '@seerial/api';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { catalogToMusicTrack, isCatalogTrack } from '@/shared/catalog/catalog-tracks';
import { pumpDownloads, setDownloadConnection } from '@/shared/offline/download-manager';
import { useDownloadsStore } from '@/shared/offline/downloads-store';
import { apiBaseUrl, useSessionStore } from '@/shared/session/session-store';
import { prefersAtmos, useSettingsStore } from '@/shared/settings/settings-store';
import { SeerialPlayer } from '../../../modules/seerial-player';
import { flushPlays, playHistory } from './play-history';
import { player } from './player-controller';
import { usePlayerStore } from './player-store';

/** Autoplay starts when this many songs are left in the queue */
const AUTOPLAY_REMAINING = 2;
const AUTOPLAY_SONGS = 20;

/** Gets the catalog songs after the next one ready on the server (the next one is preloaded natively) */
function prefetchUpcoming(index: number): void {
  const { queue } = usePlayerStore.getState();
  const ids = queue
    .slice(index + 2, index + 4)
    .filter(isCatalogTrack)
    .map((item) => item.catalogId)
    .filter((id): id is string => !!id);
  if (ids.length > 0) void catalogApi.prefetch(ids).catch(() => undefined);
}

/** Similar songs from the catalog when the queue is about to end, like Apple Music */
async function maybeAutoplay(index: number): Promise<void> {
  const { queue, autoplayAdded, repeatMode } = usePlayerStore.getState();
  if (!useSettingsStore.getState().autoplay || autoplayAdded || repeatMode !== 'off') return;
  if (queue.length === 0 || index < queue.length - AUTOPLAY_REMAINING) return;

  const seed = queue[index];
  const artistName = seed?.artists[0] ?? seed?.albumArtists[0]?.name;
  if (!seed || !artistName) return;

  usePlayerStore.setState({ autoplayAdded: true });
  try {
    const radio = await catalogApi.getRadio(
      seed.catalogArtistId ? { artistId: seed.catalogArtistId } : { artistName },
    );
    const queued = new Set(queue.map((item) => item.catalogId ?? item.id));
    const tracks = radio
      .filter((track) => !queued.has(track.id) && !queued.has(track.libraryMatch?.songId ?? ''))
      .slice(0, AUTOPLAY_SONGS)
      .map(catalogToMusicTrack);
    await player.appendAutoplay(tracks);
  } catch {
    // Without the catalog the queue simply ends
  }
}

/**
 * Keeps the JavaScript mirror of the player in sync with the native engine, gives the engine the
 * server connection it needs to ask for streams, records plays, prefetches and autoplays.
 * Renders nothing.
 */
export function PlayerBridge() {
  const server = useSessionStore((state) => state.server);
  const token = useSessionStore((state) => state.token);
  const atmosMode = useSettingsStore((state) => state.atmosMode);

  useEffect(() => {
    SeerialPlayer.configure({
      baseUrl: apiBaseUrl(server),
      token: token ?? '',
      preferAtmos: prefersAtmos(atmosMode),
    });
  }, [server, token, atmosMode]);

  useEffect(() => {
    useDownloadsStore.getState().load();

    const subscriptions = [
      SeerialPlayer.addListener('onStateChange', ({ state }) => {
        usePlayerStore.setState({ state, ...(state === 'error' ? {} : { error: null }) });
        if (state === 'paused') player.persist();
      }),
      SeerialPlayer.addListener('onTrackChange', ({ index, stream }) => {
        if (index < 0) {
          playHistory.trackStarted(null, null);
          usePlayerStore.setState({ index: -1, stream: null, positionMs: 0, durationMs: 0 });
          return;
        }
        const { queue, context } = usePlayerStore.getState();
        playHistory.trackStarted(queue[index] ?? null, context);
        usePlayerStore.setState({
          index,
          stream,
          durationMs: (queue[index]?.duration ?? 0) * 1000,
        });
        player.persist();
        prefetchUpcoming(index);
        void maybeAutoplay(index);
      }),
      SeerialPlayer.addListener('onProgress', ({ positionMs, durationMs }) => {
        playHistory.progress(positionMs);
        usePlayerStore.setState({ positionMs, ...(durationMs > 0 ? { durationMs } : {}) });
      }),
      SeerialPlayer.addListener('onError', ({ message }) => {
        usePlayerStore.setState({ error: message });
      }),
    ];

    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void flushPlays();
        pumpDownloads();
      }
    });

    const network = NetInfo.addEventListener((info) => {
      setDownloadConnection(info.type === 'wifi' || info.type === 'ethernet');
      if (info.isConnected) {
        void flushPlays();
        pumpDownloads();
      }
    });

    void player.restore();
    void flushPlays();
    pumpDownloads();

    return () => {
      for (const subscription of subscriptions) subscription.remove();
      appState.remove();
      network();
    };
  }, []);

  return null;
}
