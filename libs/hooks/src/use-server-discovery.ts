import { createServerClient } from '@seerial/api'
import type { BasicUser, DiscoveredServer, PersistedServer } from '@seerial/domain'
import { useCallback, useEffect, useRef, useState } from 'react'

const DEFAULT_PORT = 34200
const PROBE_TIMEOUT = 5000
const SAVED_SERVERS_KEY = 'auth:servers'
const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

// Persistence helpers

function loadSavedServers(): PersistedServer[] {
  try {
    const raw = localStorage.getItem(SAVED_SERVERS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function persistServer(server: PersistedServer) {
  const saved = loadSavedServers()
  const index = saved.findIndex((s) => s.url === server.url)
  if (index === -1) saved.push(server)
  else if (saved[index].id === server.id && saved[index].name === server.name) return
  else saved[index] = { ...saved[index], ...server }
  localStorage.setItem(SAVED_SERVERS_KEY, JSON.stringify(saved))
}

/**
 * Keeps a server in the list shown on the next visits, also when the network search found it:
 * if it ever stops answering it still shows up (as offline) instead of disappearing.
 */
export const rememberServer = (server: PersistedServer): void => {
  try {
    persistServer({ name: server.name, url: server.url, ...(server.id ? { id: server.id } : {}) })
  } catch {
    /* ignore */
  }
}

// Probing

interface ProbeResult {
  id?: string
  name: string
  users: BasicUser[]
}

/**
 * Attempts to reach a server at `url` through the unauthenticated /api/servers/public
 * endpoint (name + users for the profile picker). Everything else on the server requires a
 * session, so this is the only thing a client can ask before login.
 * Returns null if the server is unreachable or times out.
 */
async function probeServer(url: string, timeout = PROBE_TIMEOUT): Promise<ProbeResult | null> {
  const client = createServerClient(url)

  try {
    const { data } = await Promise.race([
      client.get('/servers/public'),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeout)),
    ])

    return {
      id: typeof data?.data?.id === 'string' ? data.data.id : undefined,
      name: data?.data?.name ?? url,
      users: (data?.data?.users as BasicUser[]) ?? [],
    }
  } catch {
    return null
  }
}

// Discovery candidates

function getAutoDiscoveryCandidates(): string[] {
  const candidates = new Set<string>()
  candidates.add(`http://localhost:${DEFAULT_PORT}`)

  // The web client opened from another computer of the network (http://192.168.1.44:34200) is
  // served by the server it manages: the page's own address, whatever its port or protocol.
  // Not for pages of this computer, nor for the apps (tauri://localhost, http://tauri.localhost)
  const { protocol, hostname, origin } = window.location
  const isWebPage = protocol === 'http:' || protocol === 'https:'
  if (isWebPage && !LOCALHOST_HOSTS.has(hostname) && !hostname.endsWith('.localhost')) {
    candidates.add(origin)
  }

  return [...candidates]
}

function normalizeUrl(host: string, port: number | string): string {
  const clean = host
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/\/$/, '')
  return `http://${clean}:${port}`
}

function isPrivateIpv4(value: string): boolean {
  const match = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!match) return false

  const octets = match.slice(1).map(Number)
  if (octets.some((octet) => octet < 0 || octet > 255)) return false

  const [first, second] = octets
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168)
}

function toCanonicalServerUrl(url: string, privateIp: string | null): string {
  if (!privateIp) return url

  try {
    const parsed = new URL(url)
    if (!LOCALHOST_HOSTS.has(parsed.hostname)) return url

    parsed.hostname = privateIp
    return parsed.toString().replace(/\/$/, '')
  } catch {
    return url
  }
}

async function detectPrivateIpv4(): Promise<string | null> {
  const host = window.location.hostname
  if (isPrivateIpv4(host)) return host

  const PeerConnection =
    window.RTCPeerConnection ||
    (window as Window & { webkitRTCPeerConnection?: typeof RTCPeerConnection }).webkitRTCPeerConnection

  if (!PeerConnection) return null

  return new Promise((resolve) => {
    const connection = new PeerConnection({ iceServers: [] })
    const timeout = window.setTimeout(() => {
      connection.close()
      resolve(null)
    }, 1000)

    const finish = (ip: string | null) => {
      window.clearTimeout(timeout)
      connection.close()
      resolve(ip)
    }

    connection.onicecandidate = (event) => {
      const candidate = event.candidate?.candidate
      if (!candidate) return

      const ipv4Matches = candidate.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)
      if (!ipv4Matches) return

      const privateIp = ipv4Matches.find(isPrivateIpv4)
      if (privateIp) {
        finish(privateIp)
      }
    }

    void connection.createDataChannel('discover-ip')
    void connection
      .createOffer()
      .then((offer) => connection.setLocalDescription(offer))
      .catch(() => finish(null))
  })
}

// Hook

/** Milliseconds between two searches of the local network */
const NETWORK_SCAN_INTERVAL = 20000
/** Milliseconds between two attempts to reach a server that did not answer */
const OFFLINE_RETRY_INTERVAL = 5000

/** See `DiscoveredServer.priority`: the network search gives its order from 0 upwards. */
const LOCAL_PRIORITY = -1
const SAVED_PRIORITY = 1000

/** Whether two entries are the same server, maybe at different addresses. */
export function isSameServer(a: DiscoveredServer, b: { id?: string; name: string; url: string }): boolean {
  if (a.id && b.id) return a.id === b.id
  // Servers saved before their identifier was known: by name, unless it is only the address
  return a.name === b.name && a.name !== a.url && b.name !== b.url
}

/**
 * One entry per server: when the same one answers at several addresses, the preferred one stays;
 * an address that does not answer is hidden while the server is reachable at another.
 */
export function dedupeServers(servers: DiscoveredServer[]): DiscoveredServer[] {
  const best = new Map<string, DiscoveredServer>()
  for (const server of servers) {
    if (server.status !== 'online' || !server.id) continue
    const current = best.get(server.id)
    if (!current || (server.priority ?? SAVED_PRIORITY) < (current.priority ?? SAVED_PRIORITY)) {
      best.set(server.id, server)
    }
  }
  const reachable = [...best.values()]
  return servers.filter((server) => {
    if (server.status === 'online' && server.id) return best.get(server.id) === server
    return !reachable.some((other) => other !== server && isSameServer(other, server))
  })
}

/** The best address at which a server known by its id (or name) answers now, if any. */
export function findServerElsewhere(
  servers: DiscoveredServer[],
  server: PersistedServer,
): DiscoveredServer | undefined {
  return dedupeServers(servers).find(
    (candidate) =>
      candidate.status === 'online' && candidate.url !== server.url && isSameServer(candidate, server),
  )
}

/**
 * `scanNetwork` (only available to clients that can open sockets, like the desktop app) returns
 * the addresses of the hosts of the local network listening on the server port; the ones that
 * answer as a Seerial server are added to the list.
 */
export function useServerDiscovery(scanNetwork?: (port: number) => Promise<string[]>) {
  const [servers, setServers] = useState<DiscoveredServer[]>([])
  const [privateIp, setPrivateIp] = useState<string | null>(null)

  // Patch a single server entry by key
  const patch = useCallback((key: string, updates: Partial<DiscoveredServer>) => {
    setServers((prev: DiscoveredServer[]) =>
      prev.map((s: DiscoveredServer) => (s.key === key ? { ...s, ...updates } : s)),
    )
  }, [])

  useEffect(() => {
    void detectPrivateIpv4().then((ip) => {
      if (ip) {
        setPrivateIp(ip)
      }
    })
  }, [])

  // Probe a server and update its card
  const probeAndUpdate = useCallback(
    async (url: string) => {
      const result = await probeServer(url)
      if (result) {
        const canonicalUrl = toCanonicalServerUrl(url, privateIp)
        patch(url, {
          key: canonicalUrl,
          url: canonicalUrl,
          status: 'online',
          id: result.id,
          name: result.name,
          users: result.users,
        })
      } else {
        patch(url, { status: 'offline' })
      }
    },
    [patch, privateIp],
  )

  // Run auto-discovery + load saved servers on mount
  useEffect(() => {
    const candidates = new Map<string, DiscoveredServer>()
    for (const url of getAutoDiscoveryCandidates()) {
      candidates.set(url, {
        key: url,
        name: url,
        url,
        status: 'checking',
        users: [],
        priority: LOCAL_PRIORITY,
      })
    }
    for (const saved of loadSavedServers()) {
      if (candidates.has(saved.url)) continue
      // The saved name and id: an address that no longer answers is still recognised as that
      // server when it is found at another one
      candidates.set(saved.url, {
        key: saved.url,
        name: saved.name || saved.url,
        url: saved.url,
        status: 'checking',
        users: [],
        id: saved.id,
        priority: SAVED_PRIORITY,
      })
    }

    const initial = [...candidates.values()]
    // Run again when the address of this computer is known: what was found meanwhile stays
    setServers((prev) => [
      ...prev,
      ...initial.filter((s) => !prev.some((p) => p.url === s.url || p.key === s.key)),
    ])
    initial.forEach((s) => {
      void probeAndUpdate(s.url)
    })
  }, [probeAndUpdate])

  // Search the local network, now and every few seconds while the list is on screen
  const scanRef = useRef(scanNetwork)
  scanRef.current = scanNetwork
  const canScan = scanNetwork !== undefined
  useEffect(() => {
    if (!canScan) return
    let cancelled = false
    const notServers = new Map<string, number>()

    const scan = async () => {
      const addresses = (await scanRef.current?.(DEFAULT_PORT).catch(() => [])) ?? []

      await Promise.all(
        addresses.map(async (address, priority) => {
          const url = normalizeUrl(address, DEFAULT_PORT)
          // A host that is not a server is not asked again for a while
          if ((notServers.get(url) ?? 0) > Date.now()) return
          const result = await probeServer(url, 3000)
          if (cancelled) return
          if (!result) {
            notServers.set(url, Date.now() + 5 * NETWORK_SCAN_INTERVAL)
            return
          }

          setServers((prev: DiscoveredServer[]) => {
            const found: DiscoveredServer = {
              key: url,
              name: result.name,
              url,
              status: 'online',
              users: result.users,
              id: result.id,
              priority,
            }
            const known = prev.some((s: DiscoveredServer) => s.url === url)
            return known
              ? prev.map((s: DiscoveredServer) => (s.url === url ? { ...s, ...found } : s))
              : [...prev, found]
          })
        }),
      )
    }

    void scan()
    const interval = window.setInterval(() => void scan(), NETWORK_SCAN_INTERVAL)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [canScan])

  // The servers that did not answer are asked again every few seconds, so one that comes back
  // shows up as available without leaving the screen
  const serversRef = useRef(servers)
  serversRef.current = servers
  useEffect(() => {
    let cancelled = false
    const interval = window.setInterval(() => {
      for (const server of serversRef.current) {
        if (server.status !== 'offline') continue
        void probeServer(server.url, 3000).then((result) => {
          if (cancelled || !result) return
          patch(server.key, {
            status: 'online',
            id: result.id,
            name: result.name,
            users: result.users,
          })
        })
      }
    }, OFFLINE_RETRY_INTERVAL)
    return () => {
      cancelled = true
      window.clearInterval(interval)
    }
  }, [patch])

  /**
   * Manually add a server by host + port.
   * Returns true if the server responded successfully.
   */
  const addServer = useCallback(
    async (host: string, port: number | string): Promise<boolean> => {
      const url = normalizeUrl(host, port)

      setServers((prev: DiscoveredServer[]) => {
        if (prev.find((s: DiscoveredServer) => s.key === url)) return prev
        return [...prev, { key: url, name: url, url, status: 'checking', users: [] }]
      })

      const result = await probeServer(url)

      if (result) {
        const canonicalUrl = toCanonicalServerUrl(url, privateIp)
        persistServer({ name: result.name, url: canonicalUrl, ...(result.id ? { id: result.id } : {}) })
        patch(url, {
          key: canonicalUrl,
          url: canonicalUrl,
          status: 'online',
          id: result.id,
          name: result.name,
          users: result.users,
        })
        return true
      } else {
        patch(url, { status: 'offline' })
        return false
      }
    },
    [patch, privateIp],
  )

  return { servers: dedupeServers(servers), addServer }
}
