import { installDownloadsAdapter } from './adapter';
import { useDownloadsStore } from './catalog';
import { startConnectivity } from './connectivity';
import { listenToProgress } from './queue';

/** Called once, before the first screen asks for anything. */
export async function initializeDownloads() {
  installDownloadsAdapter();
  await useDownloadsStore.getState().load();
  await listenToProgress().catch(console.error);
  await startConnectivity();
}
