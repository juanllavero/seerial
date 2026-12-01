import NetInfo from '@react-native-community/netinfo';
import { createServerClient, unwrapApiPayload } from '@seerial/api';
import { DEFAULT_PORT, type ServerInfo } from './connect-api';

const PROBE_TIMEOUT_MS = 1500;
const PARALLEL_PROBES = 40;

async function probe(url: string): Promise<ServerInfo | null> {
  const client = createServerClient(url);
  client.defaults.timeout = PROBE_TIMEOUT_MS;
  try {
    const response = await client.get('/servers/public');
    const data = unwrapApiPayload<{ name?: string }>(response.data);
    return data?.name ? { url, name: data.name } : null;
  } catch {
    return null;
  }
}

/**
 * Seerial servers of the Wi-Fi network: asks every address of the subnet of the iPhone (/24) on
 * the default port. A server on another port has to be typed by hand.
 */
export async function discoverServers(): Promise<ServerInfo[]> {
  const network = await NetInfo.fetch();
  const ip = network.type === 'wifi' ? network.details.ipAddress : null;
  const prefix = ip?.match(/^(\d+\.\d+\.\d+)\.\d+$/)?.[1];
  if (!prefix) return [];

  const urls = Array.from(
    { length: 254 },
    (_, index) => `http://${prefix}.${index + 1}:${DEFAULT_PORT}`,
  );
  const found: ServerInfo[] = [];
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const server = await probe(urls[next++]);
      if (server) found.push(server);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_PROBES }, worker));
  return found;
}
