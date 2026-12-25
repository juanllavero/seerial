import { restoreSession } from '@/shared/lib/session-backup';

// The stores read the session from `localStorage` as soon as they are imported: if the browser
// emptied it, the copy kept in IndexedDB goes back there first
void restoreSession().then(() => import('./app'));
