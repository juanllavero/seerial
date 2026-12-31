import { API, api, getAuthToken, seerialQueryClient } from '@seerial/api';
import { MessageType, type ScanActivity, type ServerUpdateStatus } from '@seerial/domain';
import { createWithEqualityFn } from 'zustand/traditional';

let webSocketUrlResolver: (() => string | null) | null = null;

/**
 * For the clients that are not served by the server (desktop): where its WebSocket is. Without a
 * resolver it is the host of the page.
 */
export function setWebSocketUrlResolver(resolver: (() => string | null) | null): void {
  webSocketUrlResolver = resolver;
}

function getWebSocketUrl(): string | null {
  if (webSocketUrlResolver) return webSocketUrlResolver();
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.host}/api`;
}

/** The connection being opened: whoever asks for one meanwhile waits for it. */
let connecting: { socket: WebSocket; promise: Promise<void> } | null = null;

function getBodyString(body: unknown, key: string): string | null {
  if (!body || typeof body !== 'object') {
    return null;
  }

  const value = (body as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : null;
}

// Message interface
interface WebSocketMessage {
  header: MessageType;
  body: unknown;
}

type WebSocketSet = (
  partial: Partial<WebSocketState> | ((state: WebSocketState) => Partial<WebSocketState>),
) => void;
type WebSocketGet = () => WebSocketState;

const IDLE_SCAN_ACTIVITY: ScanActivity = { scan: null, music: null, queued: [] };

function isServerUpdateStatus(body: unknown): body is ServerUpdateStatus {
  return !!body && typeof body === 'object' && 'state' in body && 'currentVersion' in body;
}

function isScanActivity(body: unknown): body is ScanActivity {
  return !!body && typeof body === 'object' && 'scan' in body && 'music' in body;
}

function handleScanComplete(body: unknown, set: WebSocketSet): void {
  set({ analyzing: false, analyzingLibraryId: null });
  const scannedLibraryId =
    typeof body === 'string'
      ? body
      : getBodyString(body, 'libraryId');

  void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'getAll'] });
  if (!scannedLibraryId) {
    return;
  }

  void seerialQueryClient.invalidateQueries({
    queryKey: ['libraries', 'getById', scannedLibraryId],
  });
  void seerialQueryClient.invalidateQueries({
    queryKey: ['libraries', 'content', scannedLibraryId],
  });
}

function handleMutateLibraries(body: unknown): void {
  seerialQueryClient.setQueriesData(
    { queryKey: ['libraries', 'getAll'] },
    (current: unknown[] | undefined) => {
      if (!current) return current;
      return [...current, ...(Array.isArray(body) ? body : [body])];
    },
  );
}

function handleMutateLibrary(body: unknown): void {
  const libraryId = getBodyString(body, 'libraryId');
  if (!libraryId) {
    return;
  }

  void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'getAll'] });
  void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'getById', libraryId] });
  void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'content', libraryId] });
}

function invalidateCollection(collectionId: string): void {
  void seerialQueryClient.invalidateQueries({ queryKey: ['collections', 'get', collectionId] });
  void seerialQueryClient.invalidateQueries({ queryKey: ['collections', 'content', collectionId] });
}

function handleMutateCollection(body: unknown): void {
  const collectionId = getBodyString(body, 'id');
  const libraryId = getBodyString(body, 'libraryId');

  if (collectionId) {
    seerialQueryClient.setQueriesData({ queryKey: ['collections', 'get', collectionId] }, body);
  }

  if (libraryId) {
    void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'content', libraryId] });
  }
}

function handleMutateSeries(body: unknown): void {
  const seriesId = getBodyString(body, 'id');
  const collectionId = getBodyString(body, 'collectionId');
  const libraryId = getBodyString(body, 'libraryId');

  if (seriesId) {
    seerialQueryClient.setQueriesData({ queryKey: ['series', 'get', seriesId] }, body);
  }

  if (collectionId) {
    invalidateCollection(collectionId);
  }

  if (libraryId) {
    void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'content', libraryId] });
  }
}

function handleMutateSeason(body: unknown): void {
  const seasonId = getBodyString(body, 'id');
  const seriesId = getBodyString(body, 'seriesId');

  if (seasonId) {
    seerialQueryClient.setQueriesData({ queryKey: ['seasons', 'get', seasonId] }, body);
  }

  if (seriesId) {
    void seerialQueryClient.invalidateQueries({ queryKey: ['series', 'get', seriesId] });
  }
}

function handleMutateEpisode(body: unknown): void {
  const episodeId = getBodyString(body, 'id');
  const seasonId = getBodyString(body, 'seasonId');
  const seriesId = getBodyString(body, 'seriesId');
  const videoId = getBodyString(body, 'videoId');

  if (episodeId) {
    seerialQueryClient.setQueriesData({ queryKey: ['episodes', 'get', episodeId] }, body);
  }

  if (seasonId) {
    void seerialQueryClient.invalidateQueries({ queryKey: ['seasons', 'get', seasonId] });
  }

  if (seriesId) {
    void seerialQueryClient.invalidateQueries({ queryKey: ['series', 'get', seriesId] });
  }

  if (videoId && episodeId) {
    void seerialQueryClient.invalidateQueries({
      queryKey: ['videos', 'getByEpisodeId', episodeId],
    });
  }
}

function handleMutateMovie(body: unknown): void {
  const movieId = getBodyString(body, 'id');
  const collectionId = getBodyString(body, 'collectionId');
  const libraryId = getBodyString(body, 'libraryId');

  if (movieId) {
    seerialQueryClient.setQueriesData({ queryKey: ['movies', 'get', movieId] }, body);
  }

  if (collectionId) {
    invalidateCollection(collectionId);
  }

  if (libraryId) {
    void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'content', libraryId] });
  }
}

function handleMutateAlbum(body: unknown): void {
  const albumId = getBodyString(body, 'id');
  const collectionId = getBodyString(body, 'collectionId');
  const libraryId = getBodyString(body, 'libraryId');

  if (albumId) {
    seerialQueryClient.setQueriesData({ queryKey: ['albums', 'get', albumId] }, body);
  }

  if (collectionId) {
    invalidateCollection(collectionId);
  }

  if (libraryId) {
    void seerialQueryClient.invalidateQueries({ queryKey: ['libraries', 'content', libraryId] });
  }
}

/**
 * Progress and end of the download started from this client. The server tags them with the content
 * the download is for: the ones of other downloads (other clients, the scans) are not this one.
 */
function handleDownloadMessage(message: WebSocketMessage, set: WebSocketSet, get: WebSocketGet) {
  const { downloading, downloadTargetId } = get();
  if (!downloading || !downloadTargetId || getBodyString(message.body, 'id') !== downloadTargetId) {
    return;
  }

  if (message.header === MessageType.DOWNLOAD_PROGRESS) {
    const progress = (message.body as { progress?: unknown }).progress;
    if (typeof progress === 'number') set({ downloadPercentage: progress });
    return;
  }

  if (message.header === MessageType.DOWNLOAD_ERROR) {
    // The element keeps its id: its card shows the error
    set({
      downloading: false,
      errorDownloading: true,
      downloadPercentage: 0,
      downloadTargetId: null,
    });
    return;
  }

  set({
    downloading: false,
    downloaded: true,
    errorDownloading: false,
    downloadingElementId: null,
    downloadTargetId: null,
    downloadPercentage: 0,
  });
  // The new background video / theme song of the content
  void seerialQueryClient.invalidateQueries({ queryKey: ['media', 'background'] });
}

function handleWebSocketMessage(
  message: WebSocketMessage,
  set: WebSocketSet,
  get: WebSocketGet,
): void {
  switch (message.header) {
    case MessageType.DOWNLOAD_PROGRESS:
    case MessageType.DOWNLOAD_ERROR:
    case MessageType.DOWNLOAD_COMPLETE:
      handleDownloadMessage(message, set, get);
      break;
    case MessageType.SCAN_STARTED:
      set({
        analyzing: true,
        analyzingLibraryId: typeof message.body === 'string' ? message.body : null,
      });
      break;
    case MessageType.SCAN_COMPLETE:
      handleScanComplete(message.body, set);
      break;
    case MessageType.SCAN_ACTIVITY:
      if (isScanActivity(message.body)) set({ scanActivity: message.body });
      break;
    case MessageType.SERVER_UPDATE:
      if (isServerUpdateStatus(message.body)) set({ serverUpdate: message.body });
      break;
    case MessageType.MUTATE_LIBRARIES:
      handleMutateLibraries(message.body);
      break;
    case MessageType.MUTATE_LIBRARY:
      handleMutateLibrary(message.body);
      break;
    case MessageType.MUTATE_COLLECTION:
      handleMutateCollection(message.body);
      break;
    case MessageType.MUTATE_SERIES:
      handleMutateSeries(message.body);
      break;
    case MessageType.MUTATE_SEASON:
      handleMutateSeason(message.body);
      break;
    case MessageType.MUTATE_EPISODE:
      handleMutateEpisode(message.body);
      break;
    case MessageType.MUTATE_MOVIE:
      handleMutateMovie(message.body);
      break;
    case MessageType.CONTENT_REPLACED:
      // Data and images of a content changed, some in files with the same name: load all again
      void seerialQueryClient.invalidateQueries();
      set({ imagesChangedAt: Date.now() });
      break;
    case MessageType.CONTENT_UPDATED:
      void seerialQueryClient.invalidateQueries();
      if ((message.body as { images?: unknown } | null)?.images === true) {
        set({ imagesChangedAt: Date.now() });
      }
      break;
    case MessageType.MUTATE_ALBUM:
      handleMutateAlbum(message.body);
      break;
    default:
      set({ wsMessage: message });
      break;
  }

  get().addMessageToQueue(message);
}

interface DownloadTarget {
  owner: 'movie' | 'series' | 'season';
  id: string;
}

interface WebSocketState {
  ws: WebSocket | null;
  wsMessage: WebSocketMessage | null;
  errorDownloading: boolean;
  downloading: boolean;
  downloaded: boolean;
  /** Search result being downloaded (or whose download failed) */
  downloadingElementId: string | null;
  /** Movie, series or season the download in progress is for */
  downloadTargetId: string | null;
  downloadPercentage: number;
  analyzing: boolean;
  analyzingLibraryId: string | null;
  /** What the server is scanning / downloading in the background (reported by the server). */
  scanActivity: ScanActivity;
  /** Server self-update (admins): a new version downloaded and ready to install, etc. */
  serverUpdate: ServerUpdateStatus | null;
  wsConnected: boolean;
  /** When the server last said that image files may have been replaced. 0: never. */
  imagesChangedAt: number;
  messageQueue: WebSocketMessage[];
  setDownloading: (value: boolean) => void;
  setDownloaded: (value: boolean) => void;
  setDownloadPercentage: (value: number) => void;
  connectWS: () => Promise<void>;
  disconnectWS: () => void;
  loadScanActivity: () => Promise<void>;
  loadServerUpdate: () => Promise<void>;
  /** Downloads the theme song of a content. `downloaded` turns true when it is saved */
  downloadAudio: (elementId: string, url: string, target: DownloadTarget) => Promise<void>;
  /** Downloads the background video of a content. `downloaded` turns true when it is saved */
  downloadVideo: (elementId: string, url: string, target: DownloadTarget) => Promise<void>;
  addMessageToQueue: (message: WebSocketMessage) => void;
  clearMessageQueue: () => void;
}

async function startDownload(
  endpoint: string,
  elementId: string,
  url: string,
  target: DownloadTarget,
  set: WebSocketSet,
  get: WebSocketGet,
): Promise<void> {
  set({
    downloadingElementId: elementId,
    downloadTargetId: target.id,
    downloadPercentage: 0,
    downloading: true,
    downloaded: false,
    errorDownloading: false,
  });

  try {
    // Connected before asking for it: its progress and end arrive through the socket
    await get().connectWS();
    await api.post(endpoint, { url, ...target });
  } catch (error) {
    console.error('Error downloading media:', error);
    set({ downloading: false, errorDownloading: true, downloadTargetId: null });
  }
}

export const useWebSocketStore = createWithEqualityFn<WebSocketState>((set, get) => ({
  ws: null,
  wsMessage: null,
  wsConnected: false,
  imagesChangedAt: 0,
  messageQueue: [],
  analyzing: false,
  downloaded: false,
  downloadingElementId: null,
  downloadTargetId: null,
  analyzingLibraryId: null,
  scanActivity: IDLE_SCAN_ACTIVITY,
  serverUpdate: null,
  errorDownloading: false,
  downloading: false,
  downloadPercentage: 0,

  setDownloaded: (value: boolean) => set({ downloaded: value }),
  setDownloading: (value: boolean) => set({ downloading: value }),
  setDownloadPercentage: (value: number) => set({ downloadPercentage: value }),
  addMessageToQueue: (message: WebSocketMessage) =>
    set((state: WebSocketState) => ({
      messageQueue: [...state.messageQueue, message],
    })),
  clearMessageQueue: () => set({ messageQueue: [] }),

  loadScanActivity: async () => {
    try {
      set({ scanActivity: await api.get<ScanActivity>(API.libraries.scanActivity) });
    } catch {
      // Only admins can read it; the indicator just stays hidden
    }
  },

  loadServerUpdate: async () => {
    try {
      set({ serverUpdate: await api.get<ServerUpdateStatus>(API.updates.status) });
    } catch {
      // Only admins can read it (and older servers do not have it)
    }
  },

  disconnectWS: () => {
    connecting?.socket.close();
    connecting = null;
    get().ws?.close();
    set({ ws: null, wsConnected: false });
  },

  connectWS: async () => {
    if (!get().wsConnected) {
      if (connecting) return connecting.promise;

      const wsUrl = getWebSocketUrl();
      if (!wsUrl) throw new Error('No server to connect to');

      let opening: WebSocket | null = null;
      const promise = new Promise<void>((resolve, reject) => {
        // The server only accepts clients with a session. The browser sends the session cookie;
        // a client that keeps the token in its storage passes it as a subprotocol, since a
        // WebSocket cannot carry an Authorization header
        const token = getAuthToken();
        const websocket = token
          ? new WebSocket(wsUrl, ['seerial', `bearer.${token}`])
          : new WebSocket(wsUrl);
        opening = websocket;
        const settle = () => {
          if (connecting?.socket === websocket) connecting = null;
        };

        websocket.onopen = () => {
          settle();
          set({
            wsConnected: true,
            ws: websocket,
          });
          resolve();
        };

        websocket.onerror = (err) => {
          settle();
          reject(err);
        };

        websocket.onclose = () => {
          settle();
          reject(new Error('WebSocket closed'));
          // A socket that was replaced by another one says nothing about the current one
          if (get().ws !== websocket) return;
          // A download in progress can no longer be followed: shown as failed (it may still end
          // on the server, and its file then shows up in the content)
          const lostDownload = get().downloading;
          set({
            wsConnected: false,
            ws: null,
            downloading: false,
            downloadTargetId: null,
            downloadPercentage: 0,
            ...(lostDownload && { errorDownloading: true }),
            analyzing: false,
            scanActivity: IDLE_SCAN_ACTIVITY,
          });
        };

        websocket.onmessage = (event) => {
          const message = JSON.parse(event.data);
          const wsMessage: WebSocketMessage = {
            header: message.header as MessageType,
            body: message.body,
          };

          handleWebSocketMessage(wsMessage, set, get);
        };
      });
      if (opening) connecting = { socket: opening, promise };
      return promise;
    }
  },

  downloadVideo: (elementId, url, target) =>
    startDownload(API.downloads.video, elementId, url, target, set, get),

  downloadAudio: (elementId, url, target) =>
    startDownload(API.downloads.music, elementId, url, target, set, get),
}));
