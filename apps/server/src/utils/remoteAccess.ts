import net from 'node:net';
import os from 'node:os';

/**
 * Who can reach the server. The local network (this computer, the private ranges and the
 * subnets of its own interfaces) always can: "remote" is everything outside it, as the
 * "access from outside the local network" option of the users says. Remote addresses are let in
 * only with `allowRemoteConnections`, and then the IP filter decides.
 *
 * Kept apart from the server config (which sets it with `setRemoteAccessConfig`) so that both the
 * HTTP middleware and the WebSocket upgrade can ask without loading the whole application.
 */

export interface RemoteAccessConfig {
  allowRemoteConnections: boolean;
  /** Comma separated IPs and CIDR ranges (IPv4 or IPv6) */
  remoteIpFilter?: string | null;
  /** whitelist: only the listed remote addresses; blacklist: all but them */
  remoteIpFilterMode?: string | null;
}

export type RemoteAccessDecision = 'local' | 'remote-allowed' | 'remote-disabled' | 'filtered';

interface ParsedAddress {
  family: 4 | 6;
  value: bigint;
}

/** Until the config is loaded, nothing from outside the local network gets in */
let accessConfig: RemoteAccessConfig | null = null;

export function setRemoteAccessConfig(config: RemoteAccessConfig): void {
  accessConfig = {
    allowRemoteConnections: config.allowRemoteConnections,
    remoteIpFilter: config.remoteIpFilter,
    remoteIpFilterMode: config.remoteIpFilterMode,
  };
}

function parseAddress(ip: string): ParsedAddress | null {
  const clean = ip.trim().split('%')[0] ?? ''; // Without the zone of link-local addresses

  if (net.isIPv4(clean)) {
    const value = clean.split('.').reduce((acc, octet) => (acc << 8n) + BigInt(octet), 0n);
    return { family: 4, value };
  }
  if (!net.isIPv6(clean)) return null;

  // An IPv4 address written at the end (::ffff:192.168.1.10) as its two groups
  let address = clean;
  const embedded = address.match(/(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (embedded) {
    const v4 = parseAddress(embedded)?.value ?? 0n;
    address = address.replace(
      embedded,
      `${(v4 >> 16n).toString(16)}:${(v4 & 0xffffn).toString(16)}`,
    );
  }

  const [head = '', tail] = address.split('::');
  const headGroups = head ? head.split(':') : [];
  const tailGroups = tail ? tail.split(':') : [];
  const groups =
    tail === undefined
      ? headGroups
      : [
          ...headGroups,
          ...Array<string>(8 - headGroups.length - tailGroups.length).fill('0'),
          ...tailGroups,
        ];
  if (groups.length !== 8) return null;

  return {
    family: 6,
    value: groups.reduce((acc, group) => (acc << 16n) + BigInt(`0x${group}`), 0n),
  };
}

/** IPv4 clients of a dual stack server arrive as ::ffff:a.b.c.d */
function unmapIpv4(address: ParsedAddress): ParsedAddress {
  const mappedPrefix = 0xffffn << 32n;
  if (address.family === 6 && address.value >> 32n === 0xffffn) {
    return { family: 4, value: address.value - mappedPrefix };
  }
  return address;
}

function inRange(address: ParsedAddress, cidr: string): boolean {
  const [range = '', prefixText] = cidr.split('/');
  const base = parseAddress(range);
  if (!base) return false;

  const ip = unmapIpv4(address);
  const network = unmapIpv4(base);
  if (ip.family !== network.family) return false;

  const bits = ip.family === 4 ? 32 : 128;
  const prefix = prefixText === undefined ? bits : Number.parseInt(prefixText, 10);
  if (Number.isNaN(prefix) || prefix < 0 || prefix > bits) return false;

  const shift = BigInt(bits - prefix);
  return ip.value >> shift === network.value >> shift;
}

const LOCAL_RANGES = [
  '127.0.0.0/8', // This computer
  '10.0.0.0/8',
  '172.16.0.0/12',
  '192.168.0.0/16',
  '169.254.0.0/16', // Link-local
  // Shared address space: the virtual networks of VPNs like Tailscale, reached only by the
  // devices of the user
  '100.64.0.0/10',
  '::1/128',
  'fe80::/10', // Link-local
  'fc00::/7', // Unique local
];

/** Subnets of this computer's interfaces: a local network with public addresses (IPv6) */
let interfaceSubnets: { at: number; subnets: string[] } | null = null;
const INTERFACE_SUBNETS_TTL_MS = 30_000;

function ownSubnets(): string[] {
  if (interfaceSubnets && Date.now() - interfaceSubnets.at < INTERFACE_SUBNETS_TTL_MS) {
    return interfaceSubnets.subnets;
  }
  const subnets = Object.values(os.networkInterfaces())
    .flat()
    .map((entry) => entry?.cidr)
    .filter((cidr): cidr is string => Boolean(cidr));
  interfaceSubnets = { at: Date.now(), subnets };
  return subnets;
}

/** Whether an address is of this computer or of its local network */
export function isLocalNetworkAddress(ip: string): boolean {
  const address = parseAddress(ip);
  if (!address) return false;
  return [...LOCAL_RANGES, ...ownSubnets()].some((range) => inRange(address, range));
}

/** Plain IPs and CIDR ranges only: anything else in the filter is ignored */
function filterEntries(filter: string): string[] {
  return filter
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => /^[\d.:/a-fA-F]+$/.test(entry));
}

export function decideRemoteAccess(
  ip: string,
  config: RemoteAccessConfig | null = accessConfig,
): RemoteAccessDecision {
  if (isLocalNetworkAddress(ip)) return 'local';
  if (!config?.allowRemoteConnections) return 'remote-disabled';

  const entries = filterEntries(config.remoteIpFilter ?? '');
  if (entries.length === 0) return 'remote-allowed';

  const address = parseAddress(ip);
  const listed = address !== null && entries.some((entry) => inRange(address, entry));
  const allowed = config.remoteIpFilterMode === 'blacklist' ? !listed : listed;
  return allowed ? 'remote-allowed' : 'filtered';
}

export function isAccessAllowed(ip: string): boolean {
  const decision = decideRemoteAccess(ip);
  return decision === 'local' || decision === 'remote-allowed';
}
