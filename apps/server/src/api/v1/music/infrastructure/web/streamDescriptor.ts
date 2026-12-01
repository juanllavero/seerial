import type { MusicStreamDescriptor } from '@seerial/domain';
import jwt from 'jsonwebtoken';
import { HLS_MIME_TYPE } from '@/api/v1/catalog/infrastructure/services/GrowingAudio';
import { getJwtSecret } from '@/utils/jwt-secret';
import type { PreparedMobileStream } from '../../application/usecases/PrepareMobileStreamUseCase';

/** Mobile players keep a queue and seek long after asking for the URL */
export const MOBILE_STREAM_TTL_SECONDS = 12 * 60 * 60;

/**
 * Signed URL of prepared audio. It is served by the usual `GET /songs/stream`, which only trusts
 * the path inside the token.
 */
export function signStreamDescriptor(
  userId: string,
  prepared: PreparedMobileStream,
): MusicStreamDescriptor {
  const token = jwt.sign({ userId, path: prepared.path }, getJwtSecret(), {
    expiresIn: MOBILE_STREAM_TTL_SECONDS,
  });

  const params = new URLSearchParams({ token });
  // The same route serves the file and, for songs still downloading, its HLS playlist
  if (prepared.mimeType === HLS_MIME_TYPE) params.set('format', 'hls');

  return {
    url: `/songs/stream?${params.toString()}`,
    mode: prepared.mode,
    variant: prepared.variant,
    codec: prepared.codec,
    container: prepared.container,
    channels: prepared.channels,
    isAtmos: prepared.isAtmos,
    isLossless: prepared.isLossless,
    mimeType: prepared.mimeType,
    expiresAt: new Date(Date.now() + MOBILE_STREAM_TTL_SECONDS * 1000).toISOString(),
  };
}
