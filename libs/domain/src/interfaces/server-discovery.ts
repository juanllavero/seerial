import type { BasicUser } from "./domain-user";

export type ServerStatus = "checking" | "online" | "offline";

export interface DiscoveredServer {
    key: string;
    name: string;
    url: string;
    status: ServerStatus;
    users: BasicUser[];
    /** Identifier the server answers with: the same server reached at several addresses. */
    id?: string;
    /**
     * Preference of this address when the server is reached at several (lower first): this
     * computer, then the overlay networks (ZeroTier, Tailscale), then the local network.
     */
    priority?: number;
}

export interface PersistedServer {
    name: string;
    url: string;
    /** Identifier of the server (only known for those chosen after it was added). */
    id?: string;
}

export interface BasicServer {
    id: string;
    name: string;
    status: string;
    url: string;
    users: BasicUser[];
}
