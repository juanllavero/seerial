import { createServerClient, getApiErrorMessage, unwrapApiPayload } from '@seerial/api';
import type { UserDTO } from '@seerial/domain';

export const DEFAULT_PORT = 34200;

export interface ServerInfo {
  url: string;
  name: string;
}

export interface LoginResult {
  token: string;
  user: UserDTO;
}

/** "192.168.1.10" → "http://192.168.1.10:34200"; keeps explicit schemes and ports */
export function normalizeServerUrl(input: string): string {
  let value = input
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/, '');
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  try {
    const url = new URL(value);
    // Plain IPs and local hostnames use the default Seerial port
    const isLocalHost =
      /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname) ||
      url.hostname.endsWith('.local') ||
      !url.hostname.includes('.');
    if (!url.port && url.protocol === 'http:' && isLocalHost) {
      url.port = String(DEFAULT_PORT);
    }
    return url.toString().replace(/\/+$/, '');
  } catch {
    return value;
  }
}

export async function fetchServerInfo(url: string): Promise<ServerInfo> {
  const client = createServerClient(url);
  client.defaults.timeout = 8000;
  try {
    const response = await client.get('/servers/public');
    const data = unwrapApiPayload<{ name?: string }>(response.data);
    return { url, name: data?.name || 'Seerial' };
  } catch (error) {
    throw new Error(
      `No se pudo conectar con ${url}. Comprueba la dirección y que el iPhone está en la misma red. (${getApiErrorMessage(error)})`,
    );
  }
}

export async function fetchServerUsers(url: string): Promise<UserDTO[]> {
  try {
    const response = await createServerClient(url).get('/users/public');
    return (unwrapApiPayload<UserDTO[]>(response.data) ?? []).filter((user) => !user.hideInLogin);
  } catch {
    return [];
  }
}

export async function login(url: string, username: string, password: string): Promise<LoginResult> {
  try {
    const response = await createServerClient(url).post('/users/login', { username, password });
    return unwrapApiPayload<LoginResult>(response.data);
  } catch (error) {
    throw new Error(getApiErrorMessage(error, 'Usuario o contraseña incorrectos'));
  }
}
