import { initSharedStorage } from './shared/storage/shared-storage';

// The stores read `localStorage` as soon as they are imported: the shared data goes there first
void initSharedStorage().then(() => import('./app'));
