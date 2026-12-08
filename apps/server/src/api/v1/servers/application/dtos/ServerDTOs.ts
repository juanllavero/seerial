import type { UserDTO } from '@/api/v1/users/application/dtos/UserDTOs';

export type { UserDTO };

/** Minimal user info returned by the public server-status endpoint */
export interface ServerUserDTO {
  id: string;
  username: string;
  avatar?: string;
}

export interface UpdateServerDTO {
  name?: string;
  httpPort?: number;
  httpsPort?: number;
  tunnelEnabled?: boolean;
  tunnelUrl?: string;
  httpsEnabled?: boolean;
  sslCertPath?: string;
  sslKeyPath?: string;
  sslPassword?: string;
  customUrl?: string;
  proxyHosts?: string;
  forceHttps?: boolean;
  allowRemoteConnections?: boolean;
  remoteIpFilter?: string;
  remoteIpFilterMode?: string;
  enableAutoPortMapping?: boolean;
  publicHttpPort?: number;
  publicHttpsPort?: number;
}

export interface ServerStatusResponse {
  id: string;
  name: string;
  status: string;
  users: ServerUserDTO[];
}

/** What an unauthenticated client may learn about a server (discovery + profile picker) */
export interface ServerPublicInfoResponse {
  id: string;
  name: string;
  users: ServerUserDTO[];
}

export interface ServerConfigDTO {
  smartScan: boolean;
  smartScanPeriod: string;
  generateChapters: string;
  autoSelectTracks: boolean;
  preferAudioLan: string;
  preferSubsLan: string;
  subsMode: string;
  tempTranscodeFolder: string;
  transcodeBuffer: number;
  transcodePreset: string;
  maxTranscodeProcesses: number;
  automaticUpdates: boolean;
  normalizeMusicVolume: boolean;
  musicTargetLufs: number;
}

export interface ServerConfigResponse {
  key?: string;
  value?: unknown;
  [key: string]: unknown;
}

export interface UpdateServerConfigDTO {
  smartScan?: boolean;
  smartScanPeriod?: string;
  generateChapters?: string;
  autoSelectTracks?: boolean;
  preferAudioLan?: string;
  preferSubsLan?: string;
  subsMode?: string;
  tempTranscodeFolder?: string;
  transcodeBuffer?: number;
  transcodePreset?: string;
  maxTranscodeProcesses?: number;
  automaticUpdates?: boolean;
  normalizeMusicVolume?: boolean;
  musicTargetLufs?: number;
}
