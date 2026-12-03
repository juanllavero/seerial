import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { ServerInfo } from './connect-api';
import { discoverServers } from './discover-servers';

/** Searches the network while `active`; `onSingle` is called when there is exactly one server */
export function useServerDiscovery(active: boolean, onSingle: (server: ServerInfo) => void) {
  const [servers, setServers] = useState<ServerInfo[]>([]);
  const [searching, setSearching] = useState(false);
  const running = useRef(false);
  const found = useRef(0);
  const onSingleRef = useRef(onSingle);
  onSingleRef.current = onSingle;

  const search = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setSearching(true);
    try {
      const result = await discoverServers();
      found.current = result.length;
      setServers(result);
      if (result.length === 1) onSingleRef.current(result[0]);
    } finally {
      running.current = false;
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    void search();
    // The first search fails while iOS asks for local network access: try again after answering
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && found.current === 0) void search();
    });
    return () => subscription.remove();
  }, [active, search]);

  return { servers, searching, search };
}
