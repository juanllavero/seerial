import { loadServerConfig } from '@/api/v1/servers/infrastructure/services/ServerSettings';

export interface VolumeNormalization {
  enabled: boolean;
  /** Integrated loudness (LUFS) every plain song is brought to */
  targetLufs: number;
}

export const DEFAULT_VOLUME_NORMALIZATION: VolumeNormalization = {
  enabled: true,
  targetLufs: -24,
};

export type ReadVolumeNormalization = () => Promise<VolumeNormalization>;

/** Reads the volume normalization of the server settings. */
export const readVolumeNormalization: ReadVolumeNormalization = async () => {
  const { config } = loadServerConfig();
  const target = Number(config.musicTargetLufs);
  return {
    enabled: config.normalizeMusicVolume !== false,
    targetLufs: Number.isFinite(target) ? target : DEFAULT_VOLUME_NORMALIZATION.targetLufs,
  };
};
