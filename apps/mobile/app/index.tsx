import { Redirect } from 'expo-router';
import { isSignedIn, useSessionStore } from '@/shared/session/session-store';

/** `seerialmusic:///`, the URL the app opens with */
export default function Index() {
  const signedIn = useSessionStore(isSignedIn);
  return <Redirect href={signedIn ? '/home' : '/connect'} />;
}
