/**
 * Shared Axios clients and request helpers.
 */

import axios, { AxiosHeaders, type AxiosAdapter, type AxiosInstance } from 'axios'
import { API, type HttpMethod } from './endpoints'

export const DEFAULT_API_BASE_URL = '/api'

export type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios'

declare module 'axios' {
    interface AxiosRequestConfig {
        /** For clients with an adapter of their own: ask the server, never what they keep */
        seerialRemote?: boolean
    }
}

/** The adapter axios would use, for clients that put one of their own in front of it. */
export const defaultHttpAdapter = (): AxiosAdapter => axios.getAdapter(axios.defaults.adapter)

let apiBaseUrlResolver: (() => string) | null = null

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null

/**
 * Register a callback that will be invoked whenever the API returns a 401
 * Unauthorized response. Use this to clear session state and redirect to login.
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
    unauthorizedHandler = handler
}

type UnknownObject = Record<string, unknown>

interface ApiEnvelope<TData = unknown> {
    success?: boolean
    message?: string
    data?: TData
    timestamp?: string
}

function isObject(value: unknown): value is UnknownObject {
    return typeof value === 'object' && value !== null
}

function isApiEnvelope(value: unknown): value is ApiEnvelope {
    if (!isObject(value)) {
        return false
    }

    return 'success' in value || 'message' in value || 'timestamp' in value
}

export function getApiErrorMessage(error: unknown, fallback = 'Request failed'): string {
    if (axios.isAxiosError(error)) {
        const payload = error.response?.data

        if (isApiEnvelope(payload) && typeof payload.message === 'string' && payload.message.length > 0) {
            return payload.message
        }

        if (isObject(payload)) {
            const message = payload.message
            const altError = payload.error

            if (typeof message === 'string' && message.length > 0) {
                return message
            }

            if (typeof altError === 'string' && altError.length > 0) {
                return altError
            }
        }

        if (typeof error.message === 'string' && error.message.length > 0) {
            return error.message
        }

        return fallback
    }

    if (error instanceof Error) {
        return error.message
    }

    if (typeof error === 'string' && error.length > 0) {
        return error
    }

    return fallback
}

export function getApiErrorCode(error: unknown): string | null {
    if (!axios.isAxiosError(error)) {
        return null
    }

    const payload = error.response?.data

    if (isApiEnvelope(payload) && isObject(payload.data) && typeof payload.data.code === 'string') {
        return payload.data.code
    }

    return null
}

export function unwrapApiPayload<TResponse>(payload: unknown): TResponse {
    if (!isApiEnvelope(payload)) {
        return payload as TResponse
    }

    if (payload.success === false) {
        throw new Error(payload.message ?? 'Request failed')
    }

    return payload.data as TResponse
}

function safeGetCookieValue(name: string): string | null {
    if (typeof document === 'undefined') {
        return null
    }

    try {
        const target = `${name}=`
        const cookies = document.cookie.split(';')

        for (const entry of cookies) {
            const cookie = entry.trim()
            if (cookie.startsWith(target)) {
                return decodeURIComponent(cookie.slice(target.length))
            }
        }

        return null
    } catch {
        return null
    }
}

type AuthTokenResolver = () => string | null
let authTokenResolver: AuthTokenResolver | null = null

type TokenRefreshHandler = (token: string) => void
let tokenRefreshHandler: TokenRefreshHandler | null = null

/**
 * Overrides where the Bearer token comes from. Platforms without `localStorage` or cookies
 * (React Native) keep it in their own secure storage and register it here.
 */
export function setAuthTokenResolver(resolver: AuthTokenResolver | null): void {
    authTokenResolver = resolver
}

/** Called with the renewed token the server sends in `X-New-Token`. */
export function setTokenRefreshHandler(handler: TokenRefreshHandler | null): void {
    tokenRefreshHandler = handler
}

export function getAuthToken(): string | null {
    if (authTokenResolver) {
        return authTokenResolver()
    }

    const fromStorage = safeGetLocalStorageValue('auth:token')
    if (fromStorage) {
        return fromStorage
    }

    return safeGetCookieValue('token')
}

function safeGetLocalStorageValue(key: string): string | null {
    if (typeof window === 'undefined' || !window.localStorage) {
        return null
    }

    try {
        return window.localStorage.getItem(key)
    } catch {
        return null
    }
}

export function getInitialBaseUrl(): string {
    if (apiBaseUrlResolver) {
        return apiBaseUrlResolver()
    }

    const raw = safeGetLocalStorageValue('auth:server')
    if (!raw) {
        return DEFAULT_API_BASE_URL
    }

    try {
        const server = JSON.parse(raw) as { url?: string }
        return server.url ? `${server.url}/api` : DEFAULT_API_BASE_URL
    } catch {
        return DEFAULT_API_BASE_URL
    }
}

export function setApiBaseUrlResolver(resolver: (() => string) | null): void {
    apiBaseUrlResolver = resolver
    const baseUrl = getInitialBaseUrl()
    apiClient.defaults.baseURL = baseUrl
    publicApiClient.defaults.baseURL = baseUrl
}

function safeSetCookie(name: string, value: string, maxAgeDays: number): void {
    if (typeof document === 'undefined') return
    try {
        const maxAge = maxAgeDays * 24 * 60 * 60
        // biome-ignore lint/suspicious/noDocumentCookie: cookie utility
        document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; samesite=strict`
    } catch { /* ignore */ }
}

export const apiClient: AxiosInstance = axios.create({
    baseURL: getInitialBaseUrl(),
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true,
})

apiClient.interceptors.request.use((config) => {
    const token = getAuthToken()
    const headers = AxiosHeaders.from(config.headers)

    if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`)
    }

    // The instance sends JSON by default, and with that header axios turns a FormData into JSON
    // (a file becomes `{}`). Without it the request goes out as multipart with its boundary.
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
        headers.delete('Content-Type')
    }

    config.headers = headers
    config.withCredentials = true
    return config
})

apiClient.interceptors.response.use(
    (response) => {
        const newToken = response.headers['x-new-token'] as string | undefined
        if (newToken && tokenRefreshHandler) {
            tokenRefreshHandler(newToken)
        } else if (newToken) {
            // Update localStorage token (for Bearer-auth environments)
            try {
                localStorage.setItem('auth:token', newToken)
            } catch { /* ignore */ }
            // Refresh the client-side cookie mirror (non-HttpOnly)
            safeSetCookie('token', newToken, 30)
        }
        return response
    },
    (error: unknown) => {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
            unauthorizedHandler?.()
        }
        return Promise.reject(error)
    },
)

export const publicApiClient: AxiosInstance = axios.create({
    baseURL: getInitialBaseUrl(),
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: false,
})

export function setApiBaseUrl(serverUrl: string): void {
    const baseUrl = `${serverUrl}/api`
    apiClient.defaults.baseURL = baseUrl
    publicApiClient.defaults.baseURL = baseUrl
}

export function setPublicApiBaseUrl(serverUrl: string): void {
    publicApiClient.defaults.baseURL = `${serverUrl}/api`
}

export function createServerClient(serverUrl: string): AxiosInstance {
    return axios.create({
        baseURL: `${serverUrl}/api`,
        headers: { 'Content-Type': 'application/json' },
        withCredentials: false,
    })
}

export function createAbsoluteServerClient(serverUrl: string): AxiosInstance {
    return createServerClient(serverUrl)
}

export async function authenticatedFetch<TResponse>(
    url: string,
    method: HttpMethod = 'GET',
    body?: unknown,
): Promise<TResponse> {
    const config = { method, url }

    if (body && method !== 'GET') {
        const response = await apiClient.request<TResponse>({ ...config, data: body })
        return unwrapApiPayload<TResponse>(response.data)
    }

    const response = await apiClient.request<TResponse>(config)
    return unwrapApiPayload<TResponse>(response.data)
}

export const authenticatedFetcher = async <TResponse>(url: string): Promise<TResponse> => {
    const response = await apiClient.get<TResponse>(url)
    return unwrapApiPayload<TResponse>(response.data)
}

export const fetcherWithParams = async <TResponse, TParams>([
    url,
    params,
]: [string, TParams]): Promise<TResponse> => {
    const response = await apiClient.get<TResponse>(url, { params })
    return unwrapApiPayload<TResponse>(response.data)
}

export const api = {
    get: async <TResponse, TParams = Record<string, unknown>>(
        url: string,
        params?: TParams,
    ): Promise<TResponse> => {
        const response = await apiClient.get<TResponse>(url, { params })
        return unwrapApiPayload<TResponse>(response.data)
    },

    post: async <TResponse, TBody = unknown>(url: string, data?: TBody): Promise<TResponse> => {
        const response = await apiClient.post<TResponse>(url, data)
        return unwrapApiPayload<TResponse>(response.data)
    },

    put: async <TResponse, TBody = unknown>(url: string, data?: TBody): Promise<TResponse> => {
        const response = await apiClient.put<TResponse>(url, data)
        return unwrapApiPayload<TResponse>(response.data)
    },

    patch: async <TResponse, TBody = unknown>(url: string, data?: TBody): Promise<TResponse> => {
        const response = await apiClient.patch<TResponse>(url, data)
        return unwrapApiPayload<TResponse>(response.data)
    },

    delete: async <TResponse>(url: string): Promise<TResponse> => {
        const response = await apiClient.delete<TResponse>(url)
        return unwrapApiPayload<TResponse>(response.data)
    },
}

export async function getServerConfig<TConfig>(): Promise<TConfig> {
    return api.get<TConfig>(API.servers.config)
}

export async function getServerConfigValue<TValue>(
    key: string,
    defaultValue: TValue,
): Promise<TValue> {
    const response = await api.get<{ value?: TValue }>(API.servers.configKey(key))
    return response?.value ?? defaultValue
}

export async function patchServerConfig(
    key: string,
    value: unknown,
): Promise<void> {
    await api.patch(API.servers.config, { [key]: value })
}

interface SignedStreamUrlRequest {
    filePath: string
    localId?: string
    /** Music collection the file is an extra of (lets the server authorize a non-library file) */
    collectionId?: string
    /** Album or playlist whose songs the file is a video of, in the same way */
    albumId?: string
    playlistId?: string
    start?: number
    audio?: number
    expiresIn?: string
}

export async function getSignedVideoStreamUrlPassthrough(
    request: SignedStreamUrlRequest,
): Promise<string> {
    const response = await authenticatedFetch<string>(
        API.videoStreaming.passthroughUrl,
        'POST',
        request,
    )

    return response ? `/api${response}` : ''
}

/**
 * Gain (dB, never positive) a music or lyrics video plays with: the one of its song. null when it
 * has no song, and plays as it is.
 */
export async function getMusicVideoVolumeGain(request: {
    filePath: string
    collectionId?: string
    albumId?: string
    playlistId?: string
}): Promise<number | null> {
    return authenticatedFetch<number | null>(API.videoStreaming.volumeGain, 'POST', request)
}

/**
 * Signed URL of a subtitle file next to a video (the `externalFile` of one of its subtitle
 * tracks), for players that load it on their own. Empty when the file is no longer there.
 */
export async function getSignedExternalSubtitleUrl(request: {
    videoId?: string
    /** Extra video: its file, with its `collectionId`, `albumId` or `playlistId` */
    filePath?: string
    collectionId?: string
    albumId?: string
    playlistId?: string
    file: string
    expiresIn?: string
}): Promise<string> {
    const response = await authenticatedFetch<string | null>(
        API.videoStreaming.subtitleUrl,
        'POST',
        request,
    )

    return response ? `/api${response}` : ''
}

export type VideoPlaybackMode = 'direct' | 'remux' | 'transcode'

export interface VideoPlaybackSessionRequest {
    videoId: string
    /** ffprobe stream index of the audio track */
    audioTrack?: number
    /** ffmpeg codec names the player supports. Without them, any. */
    videoCodecs?: string[]
    audioCodecs?: string[]
    /** Audio codecs the output of the client cannot take: converted by the server */
    excludedAudioCodecs?: string[]
    maxHeight?: number
    /** kbps */
    maxBitrate?: number
    /** Lightest delivery to consider */
    minimumMode?: VideoPlaybackMode
    /** Session this one replaces */
    replaces?: string
}

export interface VideoPlaybackSession {
    mode: VideoPlaybackMode
    url: string
    /** null when direct: nothing runs on the server */
    sessionId: string | null
    /** kbps of what is sent, 0 when unknown */
    bitrate: number
    /** kbps of the original file */
    sourceBitrate: number
}

/** Ignored at the start of a download: it is still speeding up */
const SPEED_TEST_WARMUP_MS = 500

/**
 * Download speed from the server, in kbps: what it delivers during a few seconds. undefined when it
 * cannot be measured.
 */
export async function measureConnectionSpeed(durationMs = 3000): Promise<number | undefined> {
    const controller = new AbortController()
    const samples: Array<{ at: number; loaded: number }> = []
    let timeout: ReturnType<typeof setTimeout> | undefined

    try {
        await apiClient.get(API.videoStreaming.speedTest, {
            responseType: 'blob',
            signal: controller.signal,
            onDownloadProgress: (event) => {
                // Counted from the first byte: the latency of the request is not bandwidth
                timeout ??= setTimeout(() => controller.abort(), durationMs)
                samples.push({ at: performance.now(), loaded: event.loaded })
            },
        })
    } catch {
        // Hanging up is how the test ends
    } finally {
        clearTimeout(timeout)
    }

    const last = samples[samples.length - 1]
    if (!last) return undefined
    const warm = samples.find((sample) => sample.at - samples[0].at >= SPEED_TEST_WARMUP_MS)
    // A very fast connection finishes the download before warming up
    const first = warm && warm !== last ? warm : samples[0]
    const elapsed = last.at - first.at
    return elapsed > 0 ? Math.round(((last.loaded - first.loaded) * 8) / elapsed) : undefined
}

export async function createVideoPlaybackSession(
    request: VideoPlaybackSessionRequest,
): Promise<VideoPlaybackSession> {
    const session = await authenticatedFetch<VideoPlaybackSession>(
        API.videoStreaming.sessions,
        'POST',
        request,
    )

    return { ...session, url: `/api${session.url}` }
}

/**
 * Raises or lowers the quality of a transcoding session while it plays. Resolves with the kbps
 * being sent.
 */
export async function setVideoSessionQuality(
    sessionId: string,
    maxBitrate: number,
): Promise<number> {
    return authenticatedFetch<number>(API.videoStreaming.sessionQuality(sessionId), 'POST', {
        maxBitrate,
    })
}

export async function closeVideoPlaybackSession(sessionId: string): Promise<void> {
    await authenticatedFetch<boolean>(API.videoStreaming.session(sessionId), 'DELETE')
}

/**
 * Subtitle track of the file of a session, extracted by the server. Ask again until `url` is set.
 */
export async function getVideoSessionSubtitle(
    sessionId: string,
    streamIndex: number,
): Promise<{ ready: boolean; url: string | null }> {
    const subtitle = await authenticatedFetch<{ ready: boolean; url: string | null }>(
        API.videoStreaming.sessionSubtitle(sessionId, streamIndex),
        'POST',
    )

    return { ready: subtitle.ready, url: subtitle.url ? `/api${subtitle.url}` : null }
}

interface SignedAudioStreamUrlRequest {
    filePath: string
    localId?: string
    expiresIn?: string
    isWeb?: boolean
    isDesktop?: boolean
    isMobile?: boolean
}

export async function getSignedSongStreamUrl(
    request: SignedAudioStreamUrlRequest,
): Promise<string> {
    const { filePath, localId, expiresIn, isWeb, isDesktop, isMobile } = request

    const query = new URLSearchParams()
    if (typeof isWeb === 'boolean') query.set('isWeb', String(isWeb))
    if (typeof isDesktop === 'boolean') query.set('isDesktop', String(isDesktop))
    if (typeof isMobile === 'boolean') query.set('isMobile', String(isMobile))

    const endpoint = query.size > 0 ? `${API.songs.streamUrl}?${query.toString()}` : API.songs.streamUrl

    const response = await authenticatedFetch<string>(
        endpoint,
        'POST',
        { filePath, localId, expiresIn },
    )

    return response ? `/api${response}` : ''
}
